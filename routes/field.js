// This router owns the offline field-entry experience and its database sync API.
const express = require('express');
const crypto = require('crypto');
const db = require('../db');
const photoStorage = require('../photo-storage');

module.exports = () => {
  const router = express.Router();

  // Render the field shell; the client loads project and entry data after page load.
  router.get('/', (req, res) => {
    res.render('field/index');
  });

  router.get('/api/projects', async (req, res, next) => {
    try {
      const [projects, pillars] = await Promise.all([
        db('projects as p')
          .join('pillars as pl', 'pl.pillar_id', 'p.pillar_id')
          .select('p.project_id as id', 'p.project_name as name', 'pl.pillar_name as pillar')
          .orderBy('p.project_name'),
        db('pillars').select('pillar_name as name').orderBy('pillar_name'),
      ]);
      res.set('Cache-Control', 'no-store').json({ projects, pillars: pillars.map((pillar) => pillar.name) });
    } catch (error) { next(error); }
  });

  router.post('/api/sync', async (req, res, next) => {
    try {
      // Normalize the staff email so case and whitespace do not affect lookup.
      const email = String(req.body?.email || '').trim().toLowerCase();
      const entry = req.body?.entry;
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return res.status(400).json({ error: 'Enter a valid staff email address to sync.' });
      }
      if (!entry || typeof entry !== 'object' || !entry.project || !entry.date) {
        return res.status(400).json({ error: 'The field entry is incomplete.' });
      }
      const photos = Array.isArray(entry.photos) ? entry.photos : [];
      if (photos.length > 4) return res.status(400).json({ error: 'An entry can include up to four photos.' });
      if (photos.length && entry.allConsentRecorded !== true) {
        return res.status(400).json({ error: 'Confirm that everyone in the photos has consented.' });
      }
      const photoFiles = photos.map((photo) => {
        // Validate and decode base64 here before either S3 or PostgreSQL sees the image.
        const match = typeof photo?.data === 'string'
          ? photo.data.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/)
          : null;
        if (!match) throw Object.assign(new Error('A photo has an unsupported image format.'), { statusCode: 400 });
        const contents = Buffer.from(match[2], 'base64');
        if (!contents.length || contents.length > 2 * 1024 * 1024) {
          throw Object.assign(new Error('Each photo must be smaller than 2 MB after resizing.'), { statusCode: 400 });
        }
        const extension = match[1] === 'jpeg' ? '.jpg' : `.${match[1]}`;
        const fileName = `field-${crypto.randomUUID()}${extension}`;
        return {
          fileName,
          contents,
          databaseName: photoStorage.databaseNameForFileName(fileName),
        };
      });
      const staff = await db('staff').whereRaw('LOWER(BTRIM(staff_email)) = ?', [email]).first('staff_id', 'staff_role');
      // Sync authorization is email-based because Field Officers do not use the main Cognito login.
      if (!staff || String(staff.staff_role).trim().toLowerCase() !== 'field officer') {
        return res.status(403).json({ error: 'That email is not registered as a Field Officer.' });
      }
      const metrics = entry.metrics && typeof entry.metrics === 'object' ? entry.metrics : {};
      const gps = entry.gps && Number.isFinite(Number(entry.gps.latitude)) && Number.isFinite(Number(entry.gps.longitude))
        ? `${Number(entry.gps.latitude)}, ${Number(entry.gps.longitude)}` : null;
      const uploadedPhotoKeys = [];
      let created;
      try {
        // Upload object storage before the transaction; database insert failure below cleans S3 keys.
        for (const photo of photoFiles) {
          uploadedPhotoKeys.push(photoStorage.keyForFileName(photo.fileName));
          await photoStorage.putPhoto(photo.fileName, photo.contents);
        }
        created = await db.transaction(async (trx) => {
        let project;
        if (entry.createProject === true) {
          const pillarName = String(entry.pillar || '').trim();
          const pillar = await trx('pillars').whereRaw('LOWER(BTRIM(pillar_name)) = ?', [pillarName.toLowerCase()]).first('pillar_id');
          if (!pillar) throw Object.assign(new Error('Choose a valid pillar for the new project.'), { statusCode: 400 });
          const [newProject] = await trx('projects').insert({ project_name: String(entry.project).trim().slice(0, 200), pillar_id: pillar.pillar_id }).returning('project_id');
          project = newProject;
        } else {
          project = await trx('projects').whereRaw('LOWER(BTRIM(project_name)) = ?', [String(entry.project).trim().toLowerCase()]).first('project_id');
          if (!project) throw Object.assign(new Error('Choose a current project or use Create a new project.'), { statusCode: 400 });
        }
        const [entryRow] = await trx('project_entries').insert({
          project_id: project.project_id,
          entry_timestamp: new Date(`${entry.date}T12:00:00Z`),
          entry_type: String(entry.entryType || 'Update').slice(0, 100),
          location_gps: gps,
          people_served: Number.isInteger(metrics.people) ? metrics.people : null,
          employees: Number.isInteger(metrics.employees) ? metrics.employees : null,
          hours: Number.isFinite(metrics.hours) ? metrics.hours : null,
          monthly_revenue: Number.isFinite(metrics.revenue) ? metrics.revenue : null,
          note: typeof entry.note === 'string' ? entry.note.slice(0, 10000) : null,
          staff_id: staff.staff_id,
        }).returning('entry_id');
        for (const photo of photoFiles) {
          const [photoRow] = await trx('project_photos').insert({
            entry_id: entryRow.entry_id,
            photo_name: photo.databaseName,
            all_consent_recorded: true,
          }).returning('photo_id');
          await trx('project_review_status').insert({ photo_id: photoRow.photo_id, review_status: 'Pending' });
        }
        return entryRow;
        });
      } catch (error) {
        await Promise.all(uploadedPhotoKeys.map((key) => photoStorage.deletePhotoByKey(key).catch((cleanupError) => {
          console.error(`Could not clean up S3 photo object ${key}:`, cleanupError.message);
        })));
        throw error;
      }
      res.status(201).json({ ok: true, entryId: Number(created.entry_id), photoCount: photoFiles.length, reviewStatus: 'Pending' });
    } catch (error) { next(error); }
  });

  return router;
};

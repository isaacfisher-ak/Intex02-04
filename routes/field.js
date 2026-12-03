const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const db = require('../db');

module.exports = () => {
  const router = express.Router();

  router.get('/', (req, res) => {
    res.render('field/index');
  });

  router.get('/api/projects', async (req, res, next) => {
    try {
      const projects = await db('projects as p')
        .join('pillars as pl', 'pl.pillar_id', 'p.pillar_id')
        .select('p.project_id as id', 'p.project_name as name', 'pl.pillar_name as pillar')
        .orderBy('p.project_name');
      res.set('Cache-Control', 'no-store').json({ projects });
    } catch (error) { next(error); }
  });

  router.post('/api/sync', async (req, res, next) => {
    try {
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
        const match = typeof photo?.data === 'string'
          ? photo.data.match(/^data:image\/(jpeg|png|webp);base64,([A-Za-z0-9+/]+=*)$/)
          : null;
        if (!match) throw Object.assign(new Error('A photo has an unsupported image format.'), { statusCode: 400 });
        const contents = Buffer.from(match[2], 'base64');
        if (!contents.length || contents.length > 2 * 1024 * 1024) {
          throw Object.assign(new Error('Each photo must be smaller than 2 MB after resizing.'), { statusCode: 400 });
        }
        const extension = match[1] === 'jpeg' ? '.jpg' : `.${match[1]}`;
        return { fileName: `field-${crypto.randomUUID()}${extension}`, contents };
      });
      const staff = await db('staff').whereRaw('LOWER(BTRIM(staff_email)) = ?', [email]).first('staff_id', 'staff_role');
      if (!staff || String(staff.staff_role).trim().toLowerCase() !== 'field officer') {
        return res.status(403).json({ error: 'That email is not registered as a Field Officer.' });
      }
      const metrics = entry.metrics && typeof entry.metrics === 'object' ? entry.metrics : {};
      const gps = entry.gps && Number.isFinite(Number(entry.gps.latitude)) && Number.isFinite(Number(entry.gps.longitude))
        ? `${Number(entry.gps.latitude)}, ${Number(entry.gps.longitude)}` : null;
      const photoDirectory = path.resolve(__dirname, '..', 'public', 'sample-photos');
      const savedPhotoPaths = [];
      let created;
      try {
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
        if (photoFiles.length) await fs.promises.mkdir(photoDirectory, { recursive: true });
        for (const photo of photoFiles) {
          const photoPath = path.join(photoDirectory, photo.fileName);
          await fs.promises.writeFile(photoPath, photo.contents, { flag: 'wx' });
          savedPhotoPaths.push(photoPath);
          const [photoRow] = await trx('project_photos').insert({
            entry_id: entryRow.entry_id,
            photo_name: `/sample-photos/${photo.fileName}`,
            all_consent_recorded: true,
          }).returning('photo_id');
          await trx('project_review_status').insert({ photo_id: photoRow.photo_id, review_status: 'Pending' });
        }
        return entryRow;
        });
      } catch (error) {
        await Promise.all(savedPhotoPaths.map((photoPath) => fs.promises.unlink(photoPath).catch(() => {})));
        throw error;
      }
      res.status(201).json({ ok: true, entryId: Number(created.entry_id), photoCount: photoFiles.length, reviewStatus: 'Pending' });
    } catch (error) { next(error); }
  });

  return router;
};

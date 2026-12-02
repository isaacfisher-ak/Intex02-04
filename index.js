const express = require('express');
const path = require('path');
const fs = require('fs');
const db = require('./db');
const siteContentStore = require('./site-content-store');

const app = express();
const port = process.env.PORT || 3000;

app.locals.db = db;
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules', 'leaflet', 'dist')));
app.use(express.json({ limit: '1mb' }));

function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

function errorWithStatus(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function validatePageKey(req, res, next) {
  if (!siteContentStore.pageKeys.includes(req.params.pageKey)) {
    return res.status(404).json({ error: 'Unknown site page.' });
  }
  next();
}

function isContentObject(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function roleIsAllowed(role, allowedRoles) {
  return allowedRoles.includes(role);
}

function requireDemoAdminRole(req, res, next) {
  if (!roleIsAllowed(req.get('x-demo-role'), ['Admin'])) {
    return res.status(403).json({ error: 'Only an Admin can manage project records.' });
  }
  next();
}

function formatTimestamp() {
  const now = new Date();
  return `${now.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })} ${now.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })}`;
}

function serializeForHtml(value) {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, (character) => ({
    '<': '\\u003c',
    '>': '\\u003e',
    '&': '\\u0026',
    '\u2028': '\\u2028',
    '\u2029': '\\u2029',
  })[character]);
}

function getClientSiteContent(siteContent) {
  const clientContent = JSON.parse(JSON.stringify(siteContent));
  clientContent.availableProjectIds = getAvailableProjectIds(siteContent);
  const liveFeaturedProjectIds = Array.isArray(clientContent.live.work.featuredProjectIds)
    ? clientContent.live.work.featuredProjectIds
    : [];
  const draftFeaturedProjectIds = clientContent.drafts.work && Array.isArray(clientContent.drafts.work.featuredProjectIds)
    ? clientContent.drafts.work.featuredProjectIds
    : liveFeaturedProjectIds;

  clientContent.live.work = { featuredProjectIds: liveFeaturedProjectIds };
  if (clientContent.drafts.work) {
    clientContent.drafts.work = { featuredProjectIds: draftFeaturedProjectIds };
  }
  ['businesses', 'accountability', 'university'].forEach((pageKey) => {
    clientContent.live[pageKey] = {};
    if (clientContent.drafts[pageKey]) clientContent.drafts[pageKey] = {};
  });
  Object.keys(clientContent.versionHistory).forEach((pageKey) => {
    clientContent.versionHistory[pageKey] = clientContent.versionHistory[pageKey].map(({ ts, by, note }) => ({ ts, by, note }));
  });
  return clientContent;
}

function nullableNumber(value, fieldName) {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`The database returned an invalid ${fieldName}.`);
  return parsed;
}

function parseGpsCoordinates(value, projectId) {
  if (typeof value !== 'string' || !value.trim()) return null;
  const coordinates = value.split(',').map((coordinate) => Number(coordinate.trim()));
  if (coordinates.length !== 2 || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1]) ||
      coordinates[0] < -90 || coordinates[0] > 90 || coordinates[1] < -180 || coordinates[1] > 180) {
    console.warn(`Project ${projectId} has invalid GPS coordinates; its map marker will be omitted.`);
    return null;
  }
  return {
    latitude: coordinates[0],
    longitude: coordinates[1],
    gps: value.trim(),
  };
}

function resolveLocalProjectPhotoPath(photoName, projectId, photoId) {
  if (typeof photoName !== 'string') return null;
  const fileName = path.win32.basename(path.posix.basename(photoName.trim()));
  const allowedExtensions = ['.jpg', '.jpeg', '.png', '.webp', '.avif', '.gif'];
  if (!fileName || fileName === '.' || fileName === '..' ||
      !allowedExtensions.includes(path.extname(fileName).toLowerCase())) {
    console.warn(`Project ${projectId} photo ${photoId} has an invalid local filename; it will be omitted.`);
    return null;
  }

  const photoDirectory = path.resolve(__dirname, 'public', 'sample-photos');
  const photoPath = path.resolve(photoDirectory, fileName);
  if (!photoPath.toLowerCase().startsWith(`${photoDirectory}${path.sep}`.toLowerCase())) {
    console.warn(`Project ${projectId} photo ${photoId} resolves outside the photo folder; it will be omitted.`);
    return null;
  }

  try {
    if (!fs.lstatSync(photoPath).isFile()) {
      console.warn(`Project ${projectId} photo ${photoId} is not a regular file; it will be omitted.`);
      return null;
    }
  } catch (error) {
    if (error.code === 'ENOENT') {
      console.warn(`Project ${projectId} photo ${photoId} is missing from public/sample-photos; it will be omitted.`);
      return null;
    }
    throw error;
  }

  return photoPath;
}

function getLocalProjectPhotoUrl(photoName, projectId, photoId) {
  const photoPath = resolveLocalProjectPhotoPath(photoName, projectId, photoId);
  if (!photoPath) return null;

  const numericProjectId = Number(projectId);
  const numericPhotoId = Number(photoId);
  if (!Number.isSafeInteger(numericProjectId) || !Number.isSafeInteger(numericPhotoId)) return null;
  return `/project-photos/${numericProjectId}/${numericPhotoId}`;
}

async function loadSiteProjects() {
  const result = await db.raw(`
    SELECT
      p.project_id,
      p.project_name,
      p.project_description,
      pl.pillar_id,
      pl.pillar_name,
      latest.entry_timestamp,
      latest.entry_type,
      latest.location_gps,
      totals.people_served,
      totals.employees,
      totals.hours,
      totals.monthly_revenue,
      photo_data.photos
    FROM projects AS p
    JOIN pillars AS pl ON pl.pillar_id = p.pillar_id
    LEFT JOIN LATERAL (
      SELECT
        entry_timestamp,
        entry_type,
        location_gps,
        people_served,
        employees,
        hours,
        monthly_revenue
      FROM project_entries
      WHERE project_id = p.project_id
      ORDER BY entry_timestamp DESC, entry_id DESC
      LIMIT 1
    ) AS latest ON TRUE
    LEFT JOIN LATERAL (
      SELECT
        SUM(people_served) AS people_served,
        SUM(employees) AS employees,
        SUM(hours) AS hours,
        SUM(monthly_revenue) AS monthly_revenue
      FROM project_entries
      WHERE project_id = p.project_id
    ) AS totals ON TRUE
    LEFT JOIN LATERAL (
      SELECT COALESCE(
        json_agg(
          json_build_object('photoId', eligible.photo_id, 'photoName', eligible.photo_name)
          ORDER BY eligible.entry_timestamp DESC, eligible.photo_id
        ),
        '[]'::json
      ) AS photos
      FROM (
        SELECT pp.photo_id, pp.photo_name, pe.entry_timestamp
        FROM project_entries AS pe
        JOIN project_photos AS pp ON pp.entry_id = pe.entry_id
        JOIN project_review_status AS prs ON prs.photo_id = pp.photo_id
        WHERE pe.project_id = p.project_id
          AND pp.all_consent_recorded IS TRUE
          AND LOWER(BTRIM(prs.review_status)) = 'approved'
      ) AS eligible
    ) AS photo_data ON TRUE
    ORDER BY pl.pillar_name, p.project_name
  `);

  return result.rows.map((row) => {
    const coordinates = parseGpsCoordinates(row.location_gps, row.project_id);
    if (!Array.isArray(row.photos)) throw new Error(`Project ${row.project_id} returned an invalid photo list.`);
    return {
      projectId: Number(row.project_id),
      projectName: row.project_name,
      projectDescription: row.project_description,
      pillarId: Number(row.pillar_id),
      pillarName: row.pillar_name,
      entryTimestamp: row.entry_timestamp,
      entryType: row.entry_type,
      gps: coordinates ? coordinates.gps : null,
      latitude: coordinates ? coordinates.latitude : null,
      longitude: coordinates ? coordinates.longitude : null,
      peopleServed: nullableNumber(row.people_served, 'people-served value'),
      employees: nullableNumber(row.employees, 'employee count'),
      hours: nullableNumber(row.hours, 'hours value'),
      monthlyRevenue: nullableNumber(row.monthly_revenue, 'monthly revenue'),
      photos: row.photos.map((photo) => getLocalProjectPhotoUrl(photo.photoName, row.project_id, photo.photoId))
        .filter((url) => url !== null),
    };
  });
}

async function loadProjectCatalog() {
  const rows = await db('projects as p')
    .join('pillars as pl', 'pl.pillar_id', 'p.pillar_id')
    .select('p.project_id', 'p.project_name', 'p.project_description', 'pl.pillar_id', 'pl.pillar_name')
    .orderBy([{ column: 'pl.pillar_name' }, { column: 'p.project_name' }]);
  return rows.map((row) => ({
    projectId: Number(row.project_id),
    projectName: row.project_name,
    projectDescription: row.project_description,
    pillarId: Number(row.pillar_id),
    pillarName: row.pillar_name,
  }));
}

function getPublishedProjectIds(siteContent) {
  const featuredProjectIds = siteContent.live.work.featuredProjectIds;
  return [...new Set(
    (Array.isArray(featuredProjectIds) ? featuredProjectIds : [])
      .map(Number)
      .filter((projectId) => Number.isSafeInteger(projectId) && projectId > 0)
  )];
}

function getAvailableProjectIds(siteContent) {
  const availableProjectIds = Array.isArray(siteContent.availableProjectIds)
    ? siteContent.availableProjectIds
    : getPublishedProjectIds(siteContent);
  return [...new Set(
    availableProjectIds
      .map(Number)
      .filter((projectId) => Number.isSafeInteger(projectId) && projectId > 0)
  )];
}

function positiveId(value, fieldName) {
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw errorWithStatus(`${fieldName} must be a positive integer.`, 400);
  }
  return parsed;
}

function nullableRequestText(value, fieldName, maxLength, preserveWhitespace) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw errorWithStatus(`${fieldName} must be text.`, 400);
  const normalized = preserveWhitespace ? value : value.trim();
  if (!normalized.trim()) return null;
  if (normalized.length > maxLength) {
    throw errorWithStatus(`${fieldName} must be ${maxLength} characters or fewer.`, 400);
  }
  return normalized;
}

function nullableRequestNumber(value, fieldName, integerOnly) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'number' && typeof value !== 'string') {
    throw errorWithStatus(`${fieldName} must be a number.`, 400);
  }
  const parsed = Number(value);
  if (!Number.isFinite(parsed) || parsed < 0 || (integerOnly && !Number.isSafeInteger(parsed))) {
    throw errorWithStatus(`${fieldName} must be a valid non-negative ${integerOnly ? 'integer' : 'number'}.`, 400);
  }
  return parsed;
}

function nullableRequestTimestamp(value) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !Number.isFinite(Date.parse(value))) {
    throw errorWithStatus('Entry timestamp must be a valid date and time.', 400);
  }
  return new Date(value).toISOString();
}

function nullableRequestDate(value, fieldName) {
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    throw errorWithStatus(`${fieldName} must use YYYY-MM-DD.`, 400);
  }
  const parsed = new Date(`${value}T00:00:00.000Z`);
  if (!Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value) {
    throw errorWithStatus(`${fieldName} must be a valid calendar date.`, 400);
  }
  return value;
}

function nullableRequestGps(value) {
  const normalized = nullableRequestText(value, 'GPS location', 100, false);
  if (normalized === null) return null;
  const coordinates = normalized.split(',').map((coordinate) => Number(coordinate.trim()));
  if (coordinates.length !== 2 || !Number.isFinite(coordinates[0]) || !Number.isFinite(coordinates[1]) ||
      coordinates[0] < -90 || coordinates[0] > 90 || coordinates[1] < -180 || coordinates[1] > 180) {
    throw errorWithStatus('GPS location must be latitude, longitude using valid coordinates.', 400);
  }
  return normalized;
}

function projectEntryInput(body) {
  if (!isContentObject(body)) throw errorWithStatus('Entry data must be a JSON object.', 400);
  return {
    entry_timestamp: nullableRequestTimestamp(body.entryTimestamp),
    entry_type: nullableRequestText(body.entryType, 'Entry type', 100, false),
    location_gps: nullableRequestGps(body.locationGps),
    people_served: nullableRequestNumber(body.peopleServed, 'People served', true),
    employees: nullableRequestNumber(body.employees, 'Employees', true),
    hours: nullableRequestNumber(body.hours, 'Hours', false),
    monthly_revenue: nullableRequestNumber(body.monthlyRevenue, 'Monthly revenue', false),
    note: nullableRequestText(body.note, 'Entry note', 10000, true),
  };
}

function consentInput(body, requireComplete) {
  if (!isContentObject(body)) throw errorWithStatus('Consent data must be a JSON object.', 400);
  const consentGivenBy = nullableRequestText(body.consentGivenBy, 'Consent given by', 200, false);
  const consentDate = nullableRequestDate(body.consentDate, 'Consent date');
  if (requireComplete && (!consentGivenBy || !consentDate)) {
    throw errorWithStatus('A consent giver and consent date are required for a new consent record.', 400);
  }
  return {
    consent_given_by: consentGivenBy,
    consent_date: consentDate,
    guardian_name: nullableRequestText(body.guardianName, 'Guardian name', 200, false),
  };
}

async function loadAdminProjectWorkspace() {
  const [projectRows, entryRows, photoRows, consentRows, peopleRows, pillars, siteContent] = await Promise.all([
    db('projects as p')
      .join('pillars as pl', 'pl.pillar_id', 'p.pillar_id')
      .select('p.project_id', 'p.project_name', 'p.project_description', 'pl.pillar_id', 'pl.pillar_name')
      .orderBy([{ column: 'pl.pillar_id' }, { column: 'p.project_name' }]),
    db('project_entries')
      .select('entry_id', 'project_id', 'entry_timestamp', 'entry_type', 'location_gps', 'people_served', 'employees', 'hours', 'monthly_revenue', 'note')
      .orderBy([{ column: 'project_id' }, { column: 'entry_timestamp', order: 'desc' }, { column: 'entry_id', order: 'desc' }]),
    db('project_photos as pp')
      .join('project_entries as pe', 'pe.entry_id', 'pp.entry_id')
      .leftJoin('project_review_status as prs', 'prs.photo_id', 'pp.photo_id')
      .select('pp.photo_id', 'pp.entry_id', 'pp.photo_name', 'pp.all_consent_recorded', 'prs.review_status')
      .orderBy('pp.photo_id'),
    db('photo_consent as pc')
      .join('photo_people as person', 'person.person_id', 'pc.person_id')
      .select(
        'pc.consent_id',
        'pc.photo_id',
        'pc.person_id',
        'pc.consent_given_by',
        'pc.consent_date',
        'pc.guardian_name',
        'person.person_first_name',
        'person.person_last_name'
      )
      .orderBy([{ column: 'pc.photo_id' }, { column: 'pc.consent_id' }]),
    db('photo_people')
      .select('person_id', 'person_first_name', 'person_last_name')
      .orderBy([{ column: 'person_last_name' }, { column: 'person_first_name' }]),
    db('pillars').select('pillar_id', 'pillar_name').orderBy('pillar_id'),
    siteContentStore.readSiteContent(),
  ]);

  const availableProjectIds = new Set(getAvailableProjectIds(siteContent));
  const projectsById = new Map(projectRows.map((row) => [Number(row.project_id), {
    projectId: Number(row.project_id),
    projectName: row.project_name,
    projectDescription: row.project_description,
    pillarId: Number(row.pillar_id),
    pillarName: row.pillar_name,
    availableForPublish: availableProjectIds.has(Number(row.project_id)),
    entries: [],
  }]));
  const entriesById = new Map();
  entryRows.forEach((row) => {
    const project = projectsById.get(Number(row.project_id));
    if (!project) throw new Error(`Project entry ${row.entry_id} references a missing project.`);
    const entry = {
      entryId: Number(row.entry_id),
      entryTimestamp: row.entry_timestamp,
      entryType: row.entry_type,
      locationGps: row.location_gps,
      peopleServed: nullableNumber(row.people_served, 'people-served value'),
      employees: nullableNumber(row.employees, 'employee count'),
      hours: nullableNumber(row.hours, 'hours value'),
      monthlyRevenue: nullableNumber(row.monthly_revenue, 'monthly revenue'),
      note: row.note,
      photos: [],
    };
    project.entries.push(entry);
    entriesById.set(entry.entryId, entry);
  });

  const photosById = new Map();
  photoRows.forEach((row) => {
    const entry = entriesById.get(Number(row.entry_id));
    if (!entry) throw new Error(`Project photo ${row.photo_id} references a missing entry.`);
    const photo = {
      photoId: Number(row.photo_id),
      allConsentRecorded: row.all_consent_recorded === true,
      reviewStatus: typeof row.review_status === 'string' && row.review_status.trim()
        ? row.review_status.trim()
        : 'Pending',
      hasLocalImage: !!resolveLocalProjectPhotoPath(row.photo_name, 'admin review', row.photo_id),
      consentRecords: [],
    };
    entry.photos.push(photo);
    photosById.set(photo.photoId, photo);
  });

  consentRows.forEach((row) => {
    const photo = photosById.get(Number(row.photo_id));
    if (!photo) throw new Error(`Photo consent ${row.consent_id} references a missing photo.`);
    const personName = [row.person_first_name, row.person_last_name].filter(Boolean).join(' ').trim();
    photo.consentRecords.push({
      consentId: Number(row.consent_id),
      personId: Number(row.person_id),
      personName,
      consentGivenBy: row.consent_given_by,
      consentDate: row.consent_date ? String(row.consent_date).slice(0, 10) : null,
      guardianName: row.guardian_name,
    });
  });

  return {
    projects: [...projectsById.values()],
    pillars: pillars.map((row) => ({ pillarId: Number(row.pillar_id), pillarName: row.pillar_name })),
    people: peopleRows.map((row) => ({
      personId: Number(row.person_id),
      personName: [row.person_first_name, row.person_last_name].filter(Boolean).join(' ').trim() || `Person ${row.person_id}`,
    })),
    availableProjectIds: [...availableProjectIds].sort((a, b) => a - b),
  };
}
app.get('/project-photos/:projectId/:photoId', asyncRoute(async (req, res) => {
  const projectId = Number(req.params.projectId);
  const photoId = Number(req.params.photoId);
  if (!Number.isSafeInteger(projectId) || projectId < 1 || !Number.isSafeInteger(photoId) || photoId < 1) {
    return res.sendStatus(404);
  }

  const siteContent = await siteContentStore.readSiteContent();
  if (!getPublishedProjectIds(siteContent).includes(projectId) ||
      !getAvailableProjectIds(siteContent).includes(projectId)) return res.sendStatus(404);

  const photo = await db('project_photos as pp')
    .join('project_entries as pe', 'pe.entry_id', 'pp.entry_id')
    .join('project_review_status as prs', 'prs.photo_id', 'pp.photo_id')
    .where('pp.photo_id', photoId)
    .where('pe.project_id', projectId)
    .where('pp.all_consent_recorded', true)
    .whereRaw("LOWER(BTRIM(prs.review_status)) = 'approved'")
    .first('pp.photo_name');
  if (!photo) return res.sendStatus(404);

  const photoPath = resolveLocalProjectPhotoPath(photo.photo_name, projectId, photoId);
  if (!photoPath) return res.sendStatus(404);
  res.sendFile(photoPath);
}));

app.use((req, res, next) => {
  let pathname = req.path;
  let fullyDecoded = false;
  for (let attempt = 0; attempt < 10; attempt += 1) {
    try {
      const decodedPathname = decodeURIComponent(pathname);
      if (decodedPathname === pathname) {
        fullyDecoded = true;
        break;
      }
      pathname = decodedPathname;
    } catch (error) {
      return res.sendStatus(400);
    }
  }
  if (!fullyDecoded) return res.sendStatus(400);
  if (pathname.split('/').some((segment) => segment.toLowerCase() === 'sample-photos')) {
    return res.sendStatus(404);
  }
  next();
});
app.use(express.static(path.join(__dirname, 'public')));

async function loadAccountabilityData() {
  const funding = await db('funding').count({ fundingCount: 'funding_id' }).first();
  const fundingCount = nullableNumber(funding.fundingCount, 'funding count');
  if (!Number.isSafeInteger(fundingCount) || fundingCount < 0) {
    throw new Error('The database returned an invalid funding count.');
  }
  const allocations = await db('project_funding as pf')
    .join('projects as p', 'p.project_id', 'pf.project_id')
    .select('p.project_id', 'p.project_name', 'p.project_description', 'pf.funding_id', { amountAllocated: 'pf.amount_allocated' })
    .orderBy('p.project_name');
  const documents = await db('accountability_documents')
    .select('document_id', 'document_title', 'document_type', 'fiscal_year', 'published_date', 'public_url')
    .whereNotNull('public_url')
    .orderBy([{ column: 'fiscal_year', order: 'desc' }, { column: 'published_date', order: 'desc' }]);

  return {
    fundingCount,
    allocations: allocations.map((allocation) => ({
      projectId: Number(allocation.project_id),
      projectName: allocation.project_name,
      projectDescription: allocation.project_description,
      amountAllocated: nullableNumber(allocation.amountAllocated, 'project allocation'),
      fundingId: Number(allocation.funding_id),
    })),
    documents: documents.map((document) => ({
      documentId: Number(document.document_id),
      title: document.document_title,
      type: document.document_type,
      fiscalYear: document.fiscal_year,
      publishedDate: document.published_date,
      publicUrl: document.public_url,
    })),
  };
}

app.get('/api/site-projects', asyncRoute(async (req, res) => {
  if (!roleIsAllowed(req.get('x-demo-role'), ['Admin', 'Editor', 'Viewer'])) {
    return res.status(403).json({ error: 'A valid site-management role is required.' });
  }
  const [projects, siteContent] = await Promise.all([
    loadProjectCatalog(),
    siteContentStore.readSiteContent(),
  ]);
  const availableProjectIds = new Set(getAvailableProjectIds(siteContent));
  res.json({
    projects: projects.map((project) => ({
      ...project,
      availableForPublish: availableProjectIds.has(project.projectId),
    })),
  });
}));

app.get('/api/admin/project-workspace', requireDemoAdminRole, asyncRoute(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json(await loadAdminProjectWorkspace());
}));

app.patch('/api/admin/projects/:projectId', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const projectId = positiveId(req.params.projectId, 'Project ID');
  if (!isContentObject(req.body)) return res.status(400).json({ error: 'Project data must be a JSON object.' });
  const projectName = nullableRequestText(req.body.projectName, 'Project name', 200, false);
  if (!projectName) return res.status(400).json({ error: 'Project name is required.' });
  const pillarId = positiveId(req.body.pillarId, 'Pillar ID');
  const projectUpdate = { project_name: projectName, pillar_id: pillarId };
  if (Object.prototype.hasOwnProperty.call(req.body, 'projectDescription')) {
    projectUpdate.project_description = nullableRequestText(req.body.projectDescription, 'Project description', 500, true);
  }
  const pillar = await db('pillars').where('pillar_id', pillarId).first('pillar_id');
  if (!pillar) return res.status(400).json({ error: 'The selected pillar does not exist.' });

  const [updated] = await db('projects')
    .where('project_id', projectId)
    .update(projectUpdate)
    .returning(['project_id', 'project_name', 'project_description', 'pillar_id']);
  if (!updated) return res.status(404).json({ error: 'Project not found.' });
  res.json({
    projectId: Number(updated.project_id),
    projectName: updated.project_name,
    projectDescription: updated.project_description,
    pillarId: Number(updated.pillar_id),
  });
}));

app.patch('/api/admin/projects/:projectId/workspace', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const projectId = positiveId(req.params.projectId, 'Project ID');
  if (!isContentObject(req.body)) return res.status(400).json({ error: 'Project data must be a JSON object.' });
  const projectName = nullableRequestText(req.body.projectName, 'Project name', 200, false);
  if (!projectName) return res.status(400).json({ error: 'Project name is required.' });
  const pillarId = positiveId(req.body.pillarId, 'Pillar ID');
  if (!Object.prototype.hasOwnProperty.call(req.body, 'projectDescription')) {
    return res.status(400).json({ error: 'Project description must be provided.' });
  }
  const projectDescription = nullableRequestText(req.body.projectDescription, 'Project description', 500, true);
  if (!Array.isArray(req.body.entries)) {
    return res.status(400).json({ error: 'Project entries must be provided as a list.' });
  }
  const entries = req.body.entries.map((entry) => ({
    entryId: positiveId(entry && entry.entryId, 'Entry ID'),
    update: projectEntryInput(entry),
  }));
  const entryIds = entries.map((entry) => entry.entryId);
  if (new Set(entryIds).size !== entryIds.length) {
    return res.status(400).json({ error: 'Project entries must not contain duplicate IDs.' });
  }

  await db.transaction(async (trx) => {
    const project = await trx('projects').where('project_id', projectId).first('project_id');
    if (!project) throw errorWithStatus('Project not found.', 404);
    const pillar = await trx('pillars').where('pillar_id', pillarId).first('pillar_id');
    if (!pillar) throw errorWithStatus('The selected pillar does not exist.', 400);

    const existingEntryIds = (await trx('project_entries')
      .where('project_id', projectId)
      .select('entry_id'))
      .map((entry) => Number(entry.entry_id));
    const requestedEntryIds = new Set(entryIds);
    if (existingEntryIds.length !== entryIds.length ||
        existingEntryIds.some((entryId) => !requestedEntryIds.has(entryId))) {
      throw errorWithStatus('The project entries changed. Refresh the workspace and try again.', 409);
    }

    await trx('projects')
      .where('project_id', projectId)
      .update({
        project_name: projectName,
        project_description: projectDescription,
        pillar_id: pillarId,
      });
    for (const entry of entries) {
      await trx('project_entries')
        .where({ project_id: projectId, entry_id: entry.entryId })
        .update(entry.update);
    }
  });

  res.json({ projectId, projectName, projectDescription, pillarId, entriesSaved: entries.length });
}));

app.patch('/api/admin/projects/:projectId/availability', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const projectId = positiveId(req.params.projectId, 'Project ID');
  if (!isContentObject(req.body) || typeof req.body.available !== 'boolean') {
    return res.status(400).json({ error: 'Availability must be provided as a boolean.' });
  }
  const project = await db('projects').where('project_id', projectId).first('project_id');
  if (!project) return res.status(404).json({ error: 'Project not found.' });

  const availableProjectIds = await siteContentStore.updateSiteContent((content) => {
    const ids = new Set(getAvailableProjectIds(content));
    if (req.body.available) ids.add(projectId);
    else ids.delete(projectId);
    content.availableProjectIds = [...ids].sort((a, b) => a - b);
    return content.availableProjectIds;
  });
  res.json({ projectId, availableForPublish: req.body.available, availableProjectIds });
}));

app.patch('/api/admin/project-entries/:entryId', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const entryId = positiveId(req.params.entryId, 'Entry ID');
  const update = projectEntryInput(req.body);
  const [updated] = await db('project_entries')
    .where('entry_id', entryId)
    .update(update)
    .returning('entry_id');
  if (!updated) return res.status(404).json({ error: 'Project entry not found.' });
  res.json({ entryId: Number(updated.entry_id) });
}));

async function invalidatePhotoConsentReview(trx, photoId) {
  await trx('project_photos')
    .where('photo_id', photoId)
    .update({ all_consent_recorded: false });
  await trx('project_review_status')
    .where('photo_id', photoId)
    .whereRaw("LOWER(BTRIM(review_status)) = 'approved'")
    .update({ review_status: 'Pending' });
}

app.patch('/api/admin/photos/:photoId/consent-summary', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const photoId = positiveId(req.params.photoId, 'Photo ID');
  if (!isContentObject(req.body) || typeof req.body.allConsentRecorded !== 'boolean') {
    return res.status(400).json({ error: 'Consent status must be provided as a boolean.' });
  }

  const updated = await db.transaction(async (trx) => {
    const photo = await trx('project_photos').where('photo_id', photoId).first('photo_id');
    if (!photo) throw errorWithStatus('Project photo not found.', 404);
    await trx('project_photos')
      .where('photo_id', photoId)
      .update({ all_consent_recorded: req.body.allConsentRecorded });
    if (!req.body.allConsentRecorded) {
      await trx('project_review_status')
        .where('photo_id', photoId)
        .whereRaw("LOWER(BTRIM(review_status)) = 'approved'")
        .update({ review_status: 'Pending' });
    }
    return req.body.allConsentRecorded;
  });
  res.json({ photoId, allConsentRecorded: updated });
}));

app.post('/api/admin/photos/:photoId/consents', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const photoId = positiveId(req.params.photoId, 'Photo ID');
  const personId = positiveId(req.body && req.body.personId, 'Person ID');
  const consent = consentInput(req.body, true);

  const result = await db.transaction(async (trx) => {
    const photo = await trx('project_photos').where('photo_id', photoId).forUpdate().first('photo_id');
    if (!photo) throw errorWithStatus('Project photo not found.', 404);
    const person = await trx('photo_people').where('person_id', personId).first('person_id');
    if (!person) throw errorWithStatus('Person not found in the photo registry.', 404);
    const duplicate = await trx('photo_consent')
      .where({ photo_id: photoId, person_id: personId })
      .first('consent_id');
    if (duplicate) throw errorWithStatus('This person already has a consent record for the photo.', 409);

    const [created] = await trx('photo_consent')
      .insert({ photo_id: photoId, person_id: personId, ...consent })
      .returning('consent_id');
    await invalidatePhotoConsentReview(trx, photoId);
    return Number(created.consent_id);
  });
  res.status(201).json({ photoId, consentId: result });
}));

app.patch('/api/admin/photos/:photoId/consents/:consentId', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const photoId = positiveId(req.params.photoId, 'Photo ID');
  const consentId = positiveId(req.params.consentId, 'Consent ID');
  const consent = consentInput(req.body, false);

  const updated = await db.transaction(async (trx) => {
    const record = await trx('photo_consent')
      .where({ consent_id: consentId, photo_id: photoId })
      .first('consent_id');
    if (!record) throw errorWithStatus('Photo consent record not found.', 404);
    await trx('photo_consent').where('consent_id', consentId).update(consent);
    await invalidatePhotoConsentReview(trx, photoId);
    return consentId;
  });
  res.json({ photoId, consentId: updated });
}));

app.delete('/api/admin/photos/:photoId/consents/:consentId', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const photoId = positiveId(req.params.photoId, 'Photo ID');
  const consentId = positiveId(req.params.consentId, 'Consent ID');
  await db.transaction(async (trx) => {
    const record = await trx('photo_consent')
      .where({ consent_id: consentId, photo_id: photoId })
      .first('consent_id');
    if (!record) throw errorWithStatus('Photo consent record not found.', 404);
    await trx('photo_consent').where('consent_id', consentId).del();
    await invalidatePhotoConsentReview(trx, photoId);
  });
  res.json({ photoId, consentId, deleted: true });
}));

app.get('/api/admin/photos/:photoId/image', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const photoId = Number(req.params.photoId);
  if (!Number.isSafeInteger(photoId) || photoId < 1) return res.sendStatus(404);

  const photo = await db('project_photos')
    .where('photo_id', photoId)
    .first('photo_name');
  if (!photo) return res.sendStatus(404);

  const photoPath = resolveLocalProjectPhotoPath(photo.photo_name, 'admin review', photoId);
  if (!photoPath) return res.sendStatus(404);
  res.set('Cache-Control', 'private, no-store');
  res.set('X-Content-Type-Options', 'nosniff');
  res.sendFile(photoPath);
}));

app.post('/api/admin/photos/:photoId/review', requireDemoAdminRole, asyncRoute(async (req, res) => {
  const photoId = Number(req.params.photoId);
  if (!Number.isSafeInteger(photoId) || photoId < 1) {
    return res.status(400).json({ error: 'A valid photo ID is required.' });
  }
  const { status } = req.body || {};
  if (!['Approved', 'Rejected', 'Pending'].includes(status)) {
    return res.status(400).json({ error: 'Review status must be Approved, Rejected, or Pending.' });
  }

  const photo = await db('project_photos')
    .where('photo_id', photoId)
    .first('all_consent_recorded', 'photo_name');
  if (!photo) return res.status(404).json({ error: 'Project photo not found.' });
  if (status === 'Approved') {
    if (photo.all_consent_recorded !== true) {
      return res.status(409).json({ error: 'Consent must be recorded before approving this photo.' });
    }
    if (!resolveLocalProjectPhotoPath(photo.photo_name, 'admin review', photoId)) {
      return res.status(409).json({ error: 'The local image must be available before approving this photo.' });
    }
  }

  await db('project_review_status')
    .insert({ photo_id: photoId, review_status: status })
    .onConflict('photo_id')
    .merge({ review_status: status });
  res.json({ photoId, reviewStatus: status });
}));

app.post('/api/site-content/:pageKey/draft', validatePageKey, asyncRoute(async (req, res) => {
  const { role, draft } = req.body || {};
  if (!roleIsAllowed(role, ['Admin', 'Editor'])) {
    return res.status(403).json({ error: 'Only Editors and Admins can save drafts.' });
  }
  if (!isContentObject(draft)) {
    return res.status(400).json({ error: 'Draft content must be a JSON object.' });
  }

  const savedDraft = await siteContentStore.updateSiteContent((content) => {
    content.drafts[req.params.pageKey] = draft;
    content.hasDraft[req.params.pageKey] = true;
    return content.drafts[req.params.pageKey];
  });
  res.json({ draft: savedDraft });
}));

app.post('/api/site-content/:pageKey/publish', validatePageKey, asyncRoute(async (req, res) => {
  const { role, by } = req.body || {};
  if (!roleIsAllowed(role, ['Admin'])) {
    return res.status(403).json({ error: 'Only an Admin can approve and publish drafts.' });
  }

  if (req.params.pageKey === 'work') {
    const siteContent = await siteContentStore.readSiteContent();
    if (siteContent.hasDraft.work && siteContent.drafts.work) {
      const requestedIds = siteContent.drafts.work.featuredProjectIds;
      if (!Array.isArray(requestedIds)) {
        return res.status(400).json({ error: 'The project publication draft must include a project ID list.' });
      }
      const availableProjectIds = new Set(getAvailableProjectIds(siteContent));
      const projectCatalog = await loadProjectCatalog();
      const existingProjectIds = new Set(projectCatalog.map((project) => project.projectId));
      const invalidSelection = requestedIds.some((value) => {
        const projectId = Number(value);
        return !Number.isSafeInteger(projectId) || projectId < 1 ||
          !availableProjectIds.has(projectId) || !existingProjectIds.has(projectId);
      });
      if (invalidSelection) {
        return res.status(409).json({ error: 'A project is unavailable or no longer exists. Remove it from the publication draft before approving.' });
      }
    }
  }

  const result = await siteContentStore.updateSiteContent((content) => {
    if (!content.hasDraft[req.params.pageKey] || !content.drafts[req.params.pageKey]) {
      throw errorWithStatus('There is no saved draft to publish.', 409);
    }

    content.versionHistory[req.params.pageKey] ||= [];
    content.versionHistory[req.params.pageKey].unshift({
      ts: formatTimestamp(),
      by: typeof by === 'string' && by.trim() ? by.trim().slice(0, 100) : 'Admin',
      note: `Published update to ${req.params.pageKey}`,
      data: JSON.parse(JSON.stringify(content.live[req.params.pageKey])),
    });
    content.live[req.params.pageKey] = content.drafts[req.params.pageKey];
    delete content.drafts[req.params.pageKey];
    content.hasDraft[req.params.pageKey] = false;

    return {
      live: content.live[req.params.pageKey],
      versionHistory: content.versionHistory[req.params.pageKey],
    };
  });
  res.json(result);
}));

app.post('/api/site-content/:pageKey/restore', validatePageKey, asyncRoute(async (req, res) => {
  const { role, index } = req.body || {};
  if (!roleIsAllowed(role, ['Admin'])) {
    return res.status(403).json({ error: 'Only an Admin can restore a published version.' });
  }
  if (!Number.isInteger(index) || index < 0) {
    return res.status(400).json({ error: 'A valid version index is required.' });
  }

  const result = await siteContentStore.updateSiteContent((content) => {
    const history = content.versionHistory[req.params.pageKey] || [];
    const snapshot = history[index];
    if (!snapshot) throw errorWithStatus('That version was not found.', 404);

    history.unshift({
      ts: formatTimestamp(),
      by: 'Admin',
      note: `Restored ${req.params.pageKey} to a previous version`,
      data: JSON.parse(JSON.stringify(content.live[req.params.pageKey])),
    });
    content.live[req.params.pageKey] = JSON.parse(JSON.stringify(snapshot.data));
    delete content.drafts[req.params.pageKey];
    content.hasDraft[req.params.pageKey] = false;

    return {
      live: content.live[req.params.pageKey],
      versionHistory: history,
    };
  });
  res.json(result);
}));

app.use(asyncRoute(async (req, res, next) => {
  const [staffCountResult, siteContent, siteProjects, accountabilityData] = await Promise.all([
    db('staff').where('staff_role', 'Field Officer').count({ count: 'staff_id' }).first(),
    siteContentStore.readSiteContent(),
    loadSiteProjects(),
    loadAccountabilityData(),
  ]);
  const fieldOfficerCount = Number(staffCountResult.count);

  if (!Number.isSafeInteger(fieldOfficerCount) || fieldOfficerCount < 0) {
    throw new Error('The Field Officer count returned an invalid value.');
  }

  res.locals.fieldOfficerCount = fieldOfficerCount;
  res.locals.siteContent = siteContent;
  res.locals.siteProjects = siteProjects;
  res.locals.accountabilityData = accountabilityData;
  next();
}));

const pageRoutes = [
  { path: '/', view: 'index', title: 'Home', mode: 'public', page: 'home' },
  { path: '/about', view: 'public/about', title: 'About', mode: 'public', page: 'about' },
  { path: '/work', view: 'public/work', title: 'Our Work', mode: 'public', page: 'work' },
  { path: '/impact-map', view: 'public/impact-map', title: 'Impact Map', mode: 'public', page: 'map' },
  { path: '/businesses', view: 'public/businesses', title: 'Businesses', mode: 'public', page: 'businesses' },
  { path: '/accountability', view: 'public/accountability', title: 'Accountability', mode: 'public', page: 'accountability' },
  { path: '/get-involved', view: 'public/get-involved', title: 'Get Involved', mode: 'public', page: 'involved' },
  { path: '/university', view: 'public/university', title: 'University Project Board', mode: 'public', page: 'university' },
  { path: '/contact', view: 'public/contact', title: 'Contact', mode: 'public', page: 'contact' },
  { path: '/login', view: 'login', title: 'Staff Login', mode: 'login', page: 'login' },
  { path: '/admin/crm', view: 'admin/crm', title: 'CRM', mode: 'admin', page: 'crm' },
  { path: '/admin/site/home', view: 'admin/site-home', title: 'Edit Home', mode: 'admin', page: 'edit-home' },
  { path: '/admin/site/about', view: 'admin/site-about', title: 'Edit About', mode: 'admin', page: 'edit-about' },
  { path: '/admin/site/work', view: 'admin/site-work', title: 'Edit Our Work', mode: 'admin', page: 'edit-work' },
  { path: '/admin/site/impact-map', view: 'admin/site-impact-map', title: 'Edit Impact Map', mode: 'admin', page: 'edit-map' },
  { path: '/admin/site/businesses', view: 'admin/site-businesses', title: 'Edit Businesses', mode: 'admin', page: 'edit-businesses' },
  { path: '/admin/site/accountability', view: 'admin/site-accountability', title: 'Edit Accountability', mode: 'admin', page: 'edit-accountability' },
  { path: '/admin/site/get-involved', view: 'admin/site-get-involved', title: 'Edit Get Involved', mode: 'admin', page: 'edit-involved' },
  { path: '/admin/site/university', view: 'admin/site-university', title: 'Edit University Board', mode: 'admin', page: 'edit-university' },
  { path: '/admin/site/contact', view: 'admin/site-contact', title: 'Edit Contact', mode: 'admin', page: 'edit-contact' },
  { path: '/admin/field-review', view: 'admin/field-review', title: 'Field Review', mode: 'admin', page: 'field' },
  { path: '/admin/ai-donor-updates', view: 'admin/ai-donor-updates', title: 'AI Donor Updates', mode: 'admin', page: 'ai-updates' },
];

pageRoutes.forEach(({ path: routePath, view, title, mode, page }) => {
  app.get(routePath, (req, res) => {
    const featuredProjectIds = res.locals.siteContent.live.work.featuredProjectIds;
    const availableProjectIds = new Set(getAvailableProjectIds(res.locals.siteContent));
    const publishedProjectIds = new Set(
      (Array.isArray(featuredProjectIds) ? featuredProjectIds : [])
        .map(Number)
        .filter((projectId) => Number.isSafeInteger(projectId) &&
          availableProjectIds.has(projectId))
    );
    const publicProjects = res.locals.siteProjects.filter((project) => publishedProjectIds.has(project.projectId));
    const publicAccountabilityData = {
      ...res.locals.accountabilityData,
      allocations: res.locals.accountabilityData.allocations.filter((allocation) => publishedProjectIds.has(allocation.projectId)),
    };
    res.render(view, {
      title: `${title} | SRCA`,
      initialMode: mode,
      initialPage: page,
      fieldOfficerCount: res.locals.fieldOfficerCount,
      siteContentJson: serializeForHtml(getClientSiteContent(res.locals.siteContent)),
      siteProjectsJson: serializeForHtml(publicProjects),
      accountabilityDataJson: serializeForHtml(publicAccountabilityData),
    });
  });
});

app.get('/admin/photo-review', (req, res) => res.redirect('/admin/field-review'));

app.use((error, req, res, next) => {
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  console.error(`Request failed for ${req.method} ${req.path}:`, error.message);
  if (req.path.startsWith('/api/')) {
    const failureMessage = req.path.startsWith('/api/admin/')
      ? req.method === 'GET' ? 'Unable to load admin project data.' : 'Unable to update admin project data.'
      : req.method === 'POST' && req.path.startsWith('/api/site-content/')
        ? 'Unable to save site content.'
        : 'Unable to load site data.';
    return res.status(statusCode).json({
      error: statusCode >= 500 ? failureMessage : error.message,
    });
  }
  res.status(statusCode).send('Unable to load site data.');
});

app.listen(port, () => {
  console.log(`SRCA app listening on http://localhost:${port}`);
});

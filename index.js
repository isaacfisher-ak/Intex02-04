// Main application entry point.
// Express owns public pages and APIs, while Cognito and PostgreSQL provide identity/data.
const express = require('express');
const { rateLimit } = require('express-rate-limit');
const session = require('express-session');
const path = require('path');
const crypto = require('crypto');
const {
  AdminCreateUserCommand,
  AdminDeleteUserCommand,
  AdminDisableUserCommand,
  AdminEnableUserCommand,
  AdminGetUserCommand,
  InitiateAuthCommand,
  RespondToAuthChallengeCommand,
  AdminUpdateUserAttributesCommand,
  ListUsersCommand,
  CognitoIdentityProviderClient,
} = require('@aws-sdk/client-cognito-identity-provider');
const { CognitoJwtVerifier } = require('aws-jwt-verify');
const db = require('./db');
const photoStorage = require('./photo-storage');
const siteContentStore = require('./site-content-store');
const bedrockService = require('./bedrock-service');
const contactEmailService = require('./contact-email-service');

// Create and configure the HTTP server before registering routes.
const app = express();
const port = process.env.PORT || 3000;

app.locals.db = db;
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
const isProduction = process.env.NODE_ENV === 'production';
if (isProduction) app.set('trust proxy', 1);
const sessionSecret = process.env.SESSION_SECRET || (!isProduction && 'local-development-only-change-me');
if (!sessionSecret) throw new Error('SESSION_SECRET must be set in production.');
app.use(session({
  name: 'srca.sid',
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  cookie: { httpOnly: true, secure: isProduction, sameSite: 'lax', maxAge: 8 * 60 * 60 * 1000 },
}));
app.use('/vendor/leaflet', express.static(path.join(__dirname, 'node_modules', 'leaflet', 'dist')));
app.use(express.json({ limit: '12mb' }));

const contactFormRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { error: 'Too many contact submissions. Please try again later.' },
});

// Convert promise-based route handlers into Express's next(error) error flow.
function asyncRoute(handler) {
  return (req, res, next) => Promise.resolve(handler(req, res, next)).catch(next);
}

// Build status-aware errors so the final error middleware can send the right HTTP code.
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

// Factory middleware keeps route role lists explicit and easy to audit.
function requireStaffRole(allowedRoles) {
  return (req, res, next) => {
    if (!req.session.staff) {
      return res.status(401).json({ error: 'Please sign in to continue.' });
    }
    if (!roleIsAllowed(req.session.staff.role, allowedRoles)) {
      return res.status(403).json({ error: 'Your staff role does not allow this action.' });
    }
    next();
  };
}

function isAdminRole(role) {
  return roleIsAllowed(role, ['Admin', 'Boss']);
}

function requireProjectAdmin(req, res, next) {
  if (!req.session.staff) {
    return res.status(401).json({ error: 'Please sign in to continue.' });
  }
  if (!isAdminRole(req.session.staff.role)) {
    return res.status(403).json({ error: 'Only Admins can manage project records.' });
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

// Remove private CMS fields and bulky history snapshots before embedding content in public HTML.
function getClientSiteContent(siteContent, includeAdminContactSettings = false) {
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
  ['businesses', 'accountability'].forEach((pageKey) => {
    clientContent.live[pageKey] = {};
    if (clientContent.drafts[pageKey]) clientContent.drafts[pageKey] = {};
  });
  if (!includeAdminContactSettings) {
    delete clientContent.live.contact.formRecipient;
    if (clientContent.drafts.contact) delete clientContent.drafts.contact.formRecipient;
  }
  delete clientContent.live.university;
  delete clientContent.drafts.university;
  delete clientContent.versionHistory.university;
  Object.keys(clientContent.versionHistory).forEach((pageKey) => {
    clientContent.versionHistory[pageKey] = clientContent.versionHistory[pageKey].map(({ ts, by, note }) => ({ ts, by, note }));
  });
  return clientContent;
}

// PostgreSQL aggregate values may arrive as strings; validate and normalize them centrally.
function nullableNumber(value, fieldName) {
  if (value === null || value === undefined) return null;
  const parsed = Number(value);
  if (!Number.isFinite(parsed)) throw new Error(`The database returned an invalid ${fieldName}.`);
  return parsed;
}

// Invalid historical coordinates are treated as missing map data, not as a total project failure.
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

// Only database photo names that resolve to the controlled S3 key format become public URLs.
function getProjectPhotoUrl(photoName, projectId, photoId) {
  if (!photoStorage.keyFromDatabaseName(photoName)) {
    console.warn(`Project ${projectId} photo ${photoId} has an invalid photo_name; it will be omitted.`);
    return null;
  }
  const numericProjectId = Number(projectId);
  const numericPhotoId = Number(photoId);
  if (!Number.isSafeInteger(numericProjectId) || !Number.isSafeInteger(numericPhotoId)) return null;
  return `/project-photos/${numericProjectId}/${numericPhotoId}`;
}

// Stream S3 objects safely and distinguish missing objects from mid-stream failures.
function sendStoredPhoto(res, photo, cacheControl) {
  if (!photo) return res.sendStatus(404);
  res.set('Content-Type', photo.contentType);
  res.set('Cache-Control', cacheControl);
  res.set('X-Content-Type-Options', 'nosniff');
  if (Number.isFinite(photo.contentLength)) res.set('Content-Length', String(photo.contentLength));
  photo.body.on('error', (error) => {
    console.error('Could not stream photo from S3:', error.message);
    if (!res.headersSent) res.sendStatus(502);
    else res.destroy(error);
  });
  photo.body.pipe(res);
  return res;
}

async function loadSiteProjects() {
  // One lateral latest-entry query and aggregate query per project produce the public project model.
  // This avoids loading every entry in application code and keeps public metrics consistent.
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
      latest.monthly_revenue,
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
        SUM(hours) AS hours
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
    const publicPhotos = row.photos.flatMap((photo) => {
      const url = getProjectPhotoUrl(photo.photoName, row.project_id, photo.photoId);
      if (!url) return [];
      return [{
        fileName: path.win32.basename(path.posix.basename(String(photo.photoName || '').trim())),
        url,
      }];
    });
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
      photos: publicPhotos.map((photo) => photo.url),
      photoNames: publicPhotos.map((photo) => photo.fileName),
    };
  });
}

async function loadProjectCatalog() {
  // A light catalog query is used by CMS selectors; full entries remain in the admin workspace.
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
  // De-duplicate and validate published IDs defensively because JSON can be edited or restored.
  const featuredProjectIds = siteContent.live.work.featuredProjectIds;
  return [...new Set(
    (Array.isArray(featuredProjectIds) ? featuredProjectIds : [])
      .map(Number)
      .filter((projectId) => Number.isSafeInteger(projectId) && projectId > 0)
  )];
}

function getAvailableProjectIds(siteContent) {
  // Availability is persisted in JSON; old content files fall back to currently published IDs.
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
  // Reject floats, negatives, and unsafe JS numbers before they reach SQL.
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < 1) {
    throw errorWithStatus(`${fieldName} must be a positive integer.`, 400);
  }
  return parsed;
}

function nullableRequestText(value, fieldName, maxLength, preserveWhitespace) {
  // Shared text parsing prevents route-specific differences in null/whitespace handling.
  if (value === null || value === undefined || value === '') return null;
  if (typeof value !== 'string') throw errorWithStatus(`${fieldName} must be text.`, 400);
  const normalized = preserveWhitespace ? value : value.trim();
  if (!normalized.trim()) return null;
  if (normalized.length > maxLength) {
    throw errorWithStatus(`${fieldName} must be ${maxLength} characters or fewer.`, 400);
  }
  return normalized;
}

function isValidEmailAddress(value) {
  // Email length and syntax are checked consistently for both public and admin flows.
  return typeof value === 'string' &&
    value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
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
      photoName: String(row.photo_name || ''),
      allConsentRecorded: row.all_consent_recorded === true,
      reviewStatus: typeof row.review_status === 'string' && row.review_status.trim()
        ? row.review_status.trim()
        : 'Pending',
      hasPhotoObject: !!photoStorage.keyFromDatabaseName(row.photo_name),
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
// Public photo route: release an image only for published projects with approved consent.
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

  const storedPhoto = await photoStorage.getPhoto(photo.photo_name);
  return sendStoredPhoto(res, storedPhoto, 'public, max-age=60, stale-while-revalidate=120');
}));

// Decode and inspect request paths to block direct access to sample-photo paths.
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
const fieldRouter = require('./routes/field');
// Serve the offline field app and its database-backed sync routes.
app.use('/field', express.static(path.join(__dirname, 'public', 'field')));
app.use('/field', fieldRouter());
app.use(express.static(path.join(__dirname, 'public')));
// Lightweight process health endpoint for deployment/load-balancer checks.
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));
// Database health endpoint verifies a real SQL round trip rather than only app uptime.
app.get('/health/db', async (req, res) => {
  if (!db) return res.status(503).json({ status: 'not_configured' });
  try {
    await db.raw('select 1');
    return res.status(200).json({ status: 'ok' });
  } catch (error) {
    console.error('Database connectivity check failed:', error.code || error.name);
    return res.status(503).json({ status: 'unavailable' });
  }
});

// Public contact endpoint is rate-limited to reduce spam and abuse.
app.post('/api/public/contact-messages', contactFormRateLimit, asyncRoute(async (req, res) => {
  if (!isContentObject(req.body)) {
    return res.status(400).json({ error: 'Contact form data must be provided.' });
  }

  const requiredText = (value, fieldName, maxLength) => {
    const text = nullableRequestText(value, fieldName, maxLength, false);
    if (!text) throw errorWithStatus(`${fieldName} is required.`, 400);
    return text;
  };
  const firstName = requiredText(req.body.firstName, 'First name', 100);
  const lastName = requiredText(req.body.lastName, 'Last name', 100);
  const email = requiredText(req.body.email, 'Email', 254).toLowerCase();
  if (!isValidEmailAddress(email)) {
    throw errorWithStatus('Enter a valid email address.', 400);
  }

  const topic = requiredText(req.body.topic, 'Message topic', 40);
  const validTopics = ['General question', 'Partnership', 'Donation', 'Volunteering', 'Other'];
  if (!validTopics.includes(topic)) {
    throw errorWithStatus('Select a valid message topic.', 400);
  }
  const message = nullableRequestText(req.body.message, 'Message', 600, false) || '';

  const siteContent = await siteContentStore.readSiteContent();
  const recipient = siteContent.live.contact.formRecipient;
  if (!isValidEmailAddress(recipient)) {
    return res.status(503).json({ error: 'Contact form recipient is not configured.' });
  }
  if (!contactEmailService.isConfigured()) {
    return res.status(503).json({ error: 'Contact email delivery is not configured with a verified SES sender.' });
  }

  const text = [
    `Name: ${firstName} ${lastName}`,
    `Email: ${email}`,
    `Message topic: ${topic}`,
    '',
    'Message:',
    message || '(No message provided)',
  ].join('\n');

  try {
    await contactEmailService.sendContactMessage({
      recipient,
      replyTo: email,
      subject: `Contact form: ${topic}`,
      text,
    });
  } catch (error) {
    console.error('Contact form email delivery failed:', {
      name: error.name || 'UnknownError',
      message: error.message || 'No error message',
      requestId: error.$metadata?.requestId,
    });
    throw errorWithStatus('Unable to deliver the contact message.', 502);
  }

  res.json({ message: 'Your message has been sent.' });
}));

// Public inquiry endpoint stores normalized CRM data and optional organization/support relationships.
app.post('/api/public/inquiries', asyncRoute(async (req, res) => {
  if (!db) {
    return res.status(503).json({ error: 'Inquiry submissions are temporarily unavailable.' });
  }
  if (!isContentObject(req.body)) {
    return res.status(400).json({ error: 'Inquiry data must be provided.' });
  }

  const requiredText = (value, fieldName, maxLength) => {
    const text = nullableRequestText(value, fieldName, maxLength, false);
    if (!text) throw errorWithStatus(`${fieldName} is required.`, 400);
    return text;
  };
  const inquiryType = requiredText(req.body.inquiryType, 'Inquiry type', 40);
  const validInquiryTypes = ['Donor', 'Funder', 'University', 'Business', 'Volunteer/Mentor', 'Other'];
  if (!validInquiryTypes.includes(inquiryType)) {
    throw errorWithStatus('Select a valid inquiry type.', 400);
  }

  const titleValue = nullableRequestText(req.body.title, 'Title', 20, false);
  const validTitles = ['Dr.', 'Mr.', 'Ms.', 'Mrs.', 'Prof.'];
  if (titleValue && titleValue !== 'None' && !validTitles.includes(titleValue)) {
    throw errorWithStatus('Select a valid title.', 400);
  }
  const firstName = requiredText(req.body.firstName, 'First name', 100);
  const lastName = requiredText(req.body.lastName, 'Last name', 100);
  const email = requiredText(req.body.email, 'Email', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw errorWithStatus('Enter a valid email address.', 400);
  }
  const phone = nullableRequestText(req.body.phone, 'Phone', 50, false);
  const organizationRequired = ['Funder', 'University', 'Business'].includes(inquiryType);
  const organization = organizationRequired
    ? requiredText(req.body.organization, 'Organization', 200)
    : nullableRequestText(req.body.organization, 'Organization', 200, false);
  const role = organizationRequired
    ? requiredText(req.body.role, 'Role', 150)
    : nullableRequestText(req.body.role, 'Role', 150, false);
  const university = inquiryType === 'University'
    ? requiredText(req.body.university, 'University', 200)
    : null;
  const program = inquiryType === 'University'
    ? requiredText(req.body.program, 'Program', 200)
    : null;
  const country = requiredText(req.body.country, 'Country', 100);
  const validCountries = ['United States', 'Australia', 'New Zealand', 'Solomon Islands', 'United Kingdom', 'Canada', 'Other'];
  if (!validCountries.includes(country)) {
    throw errorWithStatus('Select a valid country.', 400);
  }
  const state = nullableRequestText(req.body.state, 'State / Province', 100, false);
  const givingRange = ['Donor', 'Funder'].includes(inquiryType)
    ? nullableRequestText(req.body.givingRange, 'Giving range', 50, false)
    : null;
  const sourcePage = requiredText(req.body.sourcePage, 'Source page', 200);
  const message = requiredText(req.body.message, 'Inquiry message', 5000);
  if (req.body.consentToBeContacted !== true) {
    throw errorWithStatus('Consent to be contacted is required.', 400);
  }
  if (req.body.newsletterOptIn !== undefined && typeof req.body.newsletterOptIn !== 'boolean') {
    throw errorWithStatus('Newsletter preference must be a boolean.', 400);
  }

  const readSelections = (value, fieldName, allowedValues) => {
    if (!Array.isArray(value) || value.length === 0 ||
        value.some((entry) => typeof entry !== 'string' || !allowedValues.includes(entry))) {
      throw errorWithStatus(`Select at least one valid ${fieldName}.`, 400);
    }
    return [...new Set(value)];
  };
  const pillars = readSelections(req.body.pillars, 'pillar', ['Education', 'Basic Human Needs', 'Job Creation']);
  const supportTypes = readSelections(req.body.supportTypes, 'support type', ['Funding', 'Student Projects', 'Mentoring', 'Expertise', 'In-Kind']);

  const created = await db.transaction(async (trx) => {
    await trx.raw('SELECT pg_advisory_xact_lock(hashtext(?)::bigint)', [email]);
    let submitter = await trx('submitters')
      .whereRaw('LOWER(BTRIM(submitter_email)) = ?', [email])
      .forUpdate()
      .first('submitter_id');

    let submitterId;
    const submitterDetails = {
      submitter_email: email,
      submitter_phone: phone,
      title: titleValue && titleValue !== 'None' ? titleValue : null,
      submitter_first_name: firstName,
      submitter_last_name: lastName,
    };
    if (submitter) {
      submitterId = Number(submitter.submitter_id);
      await trx('submitters').where('submitter_id', submitterId).update(submitterDetails);
    } else {
      [submitter] = await trx('submitters').insert(submitterDetails).returning('submitter_id');
      submitterId = Number(submitter.submitter_id);
    }

    if (organization) {
      const organizationDetails = {
        submitter_id: submitterId,
        organization,
        role,
        university,
        program,
      };
      const organizationUpdate = { role };
      if (inquiryType === 'University') {
        organizationUpdate.university = university;
        organizationUpdate.program = program;
      }
      await trx('submitter_organization')
        .insert(organizationDetails)
        .onConflict(['submitter_id', 'organization'])
        .merge(organizationUpdate);
    }

    const [pillarRows, supportRows] = await Promise.all([
      trx('pillars').whereIn('pillar_name', pillars).select('pillar_id', 'pillar_name'),
      trx('support_types').whereIn('support_type_name', supportTypes).select('support_type_id', 'support_type_name'),
    ]);
    if (pillarRows.length !== pillars.length || supportRows.length !== supportTypes.length) {
      throw errorWithStatus('Inquiry form options are not configured in the database. Contact the site administrator.', 503);
    }

    const [inquiry] = await trx('inquiry_info').insert({
      submitter_id: submitterId,
      inquiry_submitted_timestamp: new Date(),
      source_page: sourcePage,
      inquiry_type: inquiryType,
      state,
      country,
      giving_range: givingRange,
      inquiry_message: message,
      newsletter_opt_in: req.body.newsletterOptIn === true,
      consent_to_be_contacted: true,
      crm_record_status: 'New',
    }).returning('inquiry_id');
    const inquiryId = Number(inquiry.inquiry_id);

    await trx('inquiry_pillar').insert(pillarRows.map((row) => ({
      inquiry_id: inquiryId,
      pillar_id: row.pillar_id,
    })));
    await trx('inquiry_support').insert(supportRows.map((row) => ({
      inquiry_id: inquiryId,
      support_type_id: row.support_type_id,
    })));

    return { inquiryId, submitterId };
  });

  let aiTriageStatus = 'disabled';
  if (bedrockService.isEnabled()) {
    aiTriageStatus = 'failed';
    try {
      const staffRows = await db('staff').select('staff_first', 'staff_last', 'staff_role');
      const ownerOptions = [...new Set(staffRows
        .filter((staff) => normalizeStaffRole(staff.staff_role) && normalizeStaffRole(staff.staff_role) !== 'Field Officer')
        .map((staff) => [staff.staff_first, staff.staff_last].filter(Boolean).join(' ').trim())
        .filter(Boolean))];
      const triage = await bedrockService.triageInquiry({
        inquiryType,
        organization,
        role,
        university,
        program,
        country,
        state,
        givingRange,
        message,
        pillars,
        supportTypes,
      }, ownerOptions);
      await db('inquiry_info')
        .where('inquiry_id', created.inquiryId)
        .update({
          ai_triage_value: triage.priority,
          ai_spam_flag: triage.spamFlag,
          ai_suggested_owner: triage.suggestedOwner,
        });
      aiTriageStatus = 'completed';
    } catch (error) {
      const errorName = error instanceof Error ? error.name : 'Unknown error';
      const details = error instanceof Error ? error.message : String(error);
      const requestId = error && typeof error === 'object' ? error.$metadata?.requestId : null;
      const requestSuffix = requestId ? ` (requestId=${requestId})` : '';
      console.error(`Bedrock inquiry triage failed for inquiry ${created.inquiryId}: ${errorName}: ${details}${requestSuffix}`);
    }
  }

  res.status(201).json({ ...created, aiTriageStatus });
}));

async function loadAdminCrmData() {
  const [inquiryResult, staffRows] = await Promise.all([
    db.raw(`
      SELECT
        i.inquiry_id,
        i.submitter_id,
        COUNT(*) OVER (PARTITION BY i.submitter_id) AS submitter_inquiry_count,
        i.inquiry_submitted_timestamp,
        i.source_page,
        i.inquiry_type,
        i.state,
        i.country,
        i.giving_range,
        i.inquiry_message,
        i.newsletter_opt_in,
        i.consent_to_be_contacted,
        i.crm_record_status,
        i.staff_id,
        NULLIF(BTRIM(CONCAT_WS(' ', owner.staff_first, owner.staff_last)), '') AS staff_owner,
        i.crm_staff_notes,
        i.last_staff_response_timestamp,
        i.ai_triage_value,
        i.ai_spam_flag,
        i.ai_suggested_owner,
        i.ai_override_type,
        i.ai_staff_override_log,
        submitter.title,
        submitter.submitter_first_name,
        submitter.submitter_last_name,
        submitter.submitter_email,
        submitter.submitter_phone,
        COALESCE(organization_data.organizations, '[]'::json) AS organizations,
        COALESCE(contact_data.contacts, '[]'::json) AS additional_contacts,
        COALESCE(pillar_data.pillars, '[]'::json) AS pillars,
        COALESCE(support_data.support_types, '[]'::json) AS support_types
      FROM inquiry_info AS i
      JOIN submitters AS submitter ON submitter.submitter_id = i.submitter_id
      LEFT JOIN staff AS owner ON owner.staff_id = i.staff_id
      LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object(
          'organization', so.organization,
          'role', so.role,
          'university', so.university,
          'program', so.program
        ) ORDER BY so.organization) AS organizations
        FROM submitter_organization AS so
        WHERE so.submitter_id = i.submitter_id
      ) AS organization_data ON TRUE
      LEFT JOIN LATERAL (
        SELECT json_agg(json_build_object(
          'firstName', ac.additional_contact_first,
          'lastName', ac.additional_contact_last,
          'email', ac.additional_contact_email,
          'relation', ac.additional_contact_relation
        ) ORDER BY ac.additional_contact_last, ac.additional_contact_first, ac.additional_contact_email) AS contacts
        FROM additional_contacts AS ac
        WHERE ac.inquiry_id = i.inquiry_id
      ) AS contact_data ON TRUE
      LEFT JOIN LATERAL (
        SELECT json_agg(p.pillar_name ORDER BY p.pillar_name) AS pillars
        FROM inquiry_pillar AS ip
        JOIN pillars AS p ON p.pillar_id = ip.pillar_id
        WHERE ip.inquiry_id = i.inquiry_id
      ) AS pillar_data ON TRUE
      LEFT JOIN LATERAL (
        SELECT json_agg(st.support_type_name ORDER BY st.support_type_name) AS support_types
        FROM inquiry_support AS ins
        JOIN support_types AS st ON st.support_type_id = ins.support_type_id
        WHERE ins.inquiry_id = i.inquiry_id
      ) AS support_data ON TRUE
      ORDER BY i.inquiry_submitted_timestamp DESC, i.inquiry_id DESC
    `),
    db('staff')
      .select('staff_id', 'staff_first', 'staff_last', 'staff_role')
      .orderBy([{ column: 'staff_last' }, { column: 'staff_first' }]),
  ]);

  const records = inquiryResult.rows.map((row) => {
    const organizations = Array.isArray(row.organizations) ? row.organizations : [];
    const contacts = Array.isArray(row.additional_contacts) ? row.additional_contacts : [];
    const submittedAt = row.inquiry_submitted_timestamp
      ? new Date(row.inquiry_submitted_timestamp).toISOString()
      : null;
    const lastResponseAt = row.last_staff_response_timestamp
      ? new Date(row.last_staff_response_timestamp).toISOString()
      : null;
    const status = row.crm_record_status || 'New';
    const overdue = status === 'New' && !lastResponseAt && submittedAt !== null &&
      Date.parse(submittedAt) < Date.now() - (5 * 24 * 60 * 60 * 1000);

    return {
      id: `INQ-${row.inquiry_id}`,
      inquiryId: Number(row.inquiry_id),
      submitterId: `SUB-${row.submitter_id}`,
      repeatSubmitter: Number(row.submitter_inquiry_count) > 1,
      title: row.title || '',
      firstName: row.submitter_first_name,
      lastName: row.submitter_last_name,
      email: row.submitter_email,
      phone: row.submitter_phone || '',
      organization: organizations.map((item) => item.organization).filter(Boolean).join(', ') || 'Individual',
      role: organizations.map((item) => item.role).filter(Boolean).join(', '),
      university: organizations.map((item) => item.university).filter(Boolean).join(', '),
      program: organizations.map((item) => item.program).filter(Boolean).join(', '),
      inquiryType: row.inquiry_type || 'Unspecified',
      pillars: Array.isArray(row.pillars) ? row.pillars : [],
      supportTypes: Array.isArray(row.support_types) ? row.support_types : [],
      givingRange: row.giving_range ? String(row.giving_range).replace(/\u00e2\u20ac\u201c/g, '-') : 'N/A',
      country: row.country || '',
      state: row.state || '',
      sourcePage: row.source_page || '',
      submittedAt,
      newsletterOptIn: row.newsletter_opt_in === true,
      consentToBeContacted: row.consent_to_be_contacted === true,
      message: row.inquiry_message || '',
      status,
      overdue,
      staffOwnerId: row.staff_id === null ? null : Number(row.staff_id),
      staffOwner: row.staff_owner || 'Unassigned',
      lastResponseAt,
      staffNotes: row.crm_staff_notes || '',
      aiTriageValue: row.ai_triage_value || 'Not triaged',
      aiSpamFlag: row.ai_spam_flag || 'Not checked',
      aiSuggestedOwner: row.ai_suggested_owner || 'Unassigned',
      aiOverrideType: row.ai_override_type || 'None',
      aiOverrideLog: row.ai_staff_override_log
        ? String(row.ai_staff_override_log).split(/\r?\n/).filter(Boolean)
        : [],
      additionalContacts: contacts,
    };
  });
  const staffOptions = staffRows
    .filter((row) => normalizeStaffRole(row.staff_role) && normalizeStaffRole(row.staff_role) !== 'Field Officer')
    .map((row) => ({
      staffId: Number(row.staff_id),
      name: [row.staff_first, row.staff_last].filter(Boolean).join(' ').trim(),
    }))
    .filter((row) => row.name);

  return { records, staffOptions };
}

// CRM routes are protected by staff session middleware and explicit role allowlists.
app.get('/api/admin/crm', requireStaff, requireStaffRole(['Admin', 'Editor', 'Viewer', 'Boss']), asyncRoute(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json(await loadAdminCrmData());
}));

app.delete('/api/admin/crm/:inquiryId', requireStaff, requireStaffRole(['Admin', 'Boss']), asyncRoute(async (req, res) => {
  const inquiryId = positiveId(req.params.inquiryId, 'Inquiry ID');
  const [deleted] = await db('inquiry_info')
    .where('inquiry_id', inquiryId)
    .del()
    .returning('inquiry_id');
  if (!deleted) throw errorWithStatus('Inquiry not found.', 404);
  res.json({ inquiryId: Number(deleted.inquiry_id), deleted: true });
}));

app.patch('/api/admin/crm/:inquiryId/status', requireStaff, requireStaffRole(['Admin', 'Editor', 'Boss']), asyncRoute(async (req, res) => {
  const inquiryId = positiveId(req.params.inquiryId, 'Inquiry ID');
  const status = nullableRequestText(req.body && req.body.status, 'CRM status', 100, false);
  if (!status) throw errorWithStatus('CRM status is required.', 400);
  const [updated] = await db('inquiry_info')
    .where('inquiry_id', inquiryId)
    .update({ crm_record_status: status })
    .returning('inquiry_id');
  if (!updated) throw errorWithStatus('Inquiry not found.', 404);
  res.json({ inquiryId });
}));

app.patch('/api/admin/crm/:inquiryId/notes', requireStaff, requireStaffRole(['Admin', 'Editor', 'Boss']), asyncRoute(async (req, res) => {
  const inquiryId = positiveId(req.params.inquiryId, 'Inquiry ID');
  if (!isContentObject(req.body)) throw errorWithStatus('Staff notes must be provided.', 400);
  const notes = nullableRequestText(req.body.staffNotes, 'Staff notes', 10000, true);
  const [updated] = await db('inquiry_info')
    .where('inquiry_id', inquiryId)
    .update({ crm_staff_notes: notes })
    .returning('inquiry_id');
  if (!updated) throw errorWithStatus('Inquiry not found.', 404);
  res.json({ inquiryId });
}));

app.post('/api/admin/crm/:inquiryId/contacts', requireStaff, requireStaffRole(['Admin', 'Editor', 'Boss']), asyncRoute(async (req, res) => {
  const inquiryId = positiveId(req.params.inquiryId, 'Inquiry ID');
  if (!isContentObject(req.body)) throw errorWithStatus('Contact data must be provided.', 400);
  const requiredText = (value, fieldName, maxLength) => {
    const text = nullableRequestText(value, fieldName, maxLength, false);
    if (!text) throw errorWithStatus(`${fieldName} is required.`, 400);
    return text;
  };
  const firstName = requiredText(req.body.firstName, 'First name', 100);
  const lastName = requiredText(req.body.lastName, 'Last name', 100);
  const email = requiredText(req.body.email, 'Email', 254).toLowerCase();
  const relation = requiredText(req.body.relation, 'Relation', 200);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw errorWithStatus('Enter a valid contact email address.', 400);
  }
  const inquiry = await db('inquiry_info').where('inquiry_id', inquiryId).first('inquiry_id');
  if (!inquiry) throw errorWithStatus('Inquiry not found.', 404);
  const [created] = await db('additional_contacts')
    .insert({
      inquiry_id: inquiryId,
      additional_contact_email: email,
      additional_contact_first: firstName,
      additional_contact_last: lastName,
      additional_contact_relation: relation,
    })
    .onConflict(['inquiry_id', 'additional_contact_email'])
    .ignore()
    .returning('additional_contact_email');
  if (!created) throw errorWithStatus('That email is already an additional contact for this inquiry.', 409);
  res.status(201).json({ inquiryId });
}));

app.patch('/api/admin/crm/:inquiryId/triage', requireStaff, requireStaffRole(['Admin', 'Editor', 'Boss']), asyncRoute(async (req, res) => {
  const inquiryId = positiveId(req.params.inquiryId, 'Inquiry ID');
  if (!isContentObject(req.body)) throw errorWithStatus('Triage override data must be provided.', 400);
  const overrideType = nullableRequestText(req.body.overrideType, 'Override type', 100, false);
  const validOverrideTypes = ['Value Adjusted', 'Owner Reassigned', 'Spam Flag Changed'];
  if (!validOverrideTypes.includes(overrideType)) throw errorWithStatus('Select a valid triage override type.', 400);
  const triageValue = overrideType === 'Value Adjusted'
    ? nullableRequestText(req.body.aiTriageValue, 'AI triage value', 200, false)
    : null;
  if (overrideType === 'Value Adjusted' && !triageValue) throw errorWithStatus('AI triage value is required.', 400);
  const staffId = overrideType === 'Owner Reassigned'
    ? req.body.staffId === null ? null : positiveId(req.body.staffId, 'Staff ID')
    : null;
  const spamFlag = overrideType === 'Spam Flag Changed'
    ? nullableRequestText(req.body.spamFlag, 'Spam flag', 100, false)
    : null;
  if (overrideType === 'Spam Flag Changed' && !spamFlag) throw errorWithStatus('Spam flag is required.', 400);

  await db.transaction(async (trx) => {
    const record = await trx('inquiry_info')
      .where('inquiry_id', inquiryId)
      .forUpdate()
      .first('inquiry_id', 'ai_staff_override_log');
    if (!record) throw errorWithStatus('Inquiry not found.', 404);

    const updates = {
      ai_override_type: overrideType,
      ai_staff_override_log: [
        record.ai_staff_override_log,
        `${new Date().toISOString()} - ${req.session.staff.name || req.session.staff.email} applied ${overrideType}`,
      ].filter(Boolean).join('\n'),
    };
    if (overrideType === 'Value Adjusted') {
      updates.ai_triage_value = triageValue;
    } else if (overrideType === 'Owner Reassigned') {
      let owner = null;
      if (staffId !== null) {
        owner = await trx('staff').where('staff_id', staffId).first('staff_id', 'staff_first', 'staff_last', 'staff_role');
        if (!owner || !normalizeStaffRole(owner.staff_role) || normalizeStaffRole(owner.staff_role) === 'Field Officer') {
          throw errorWithStatus('Choose an active website staff member as the owner.', 400);
        }
      }
      updates.staff_id = staffId;
      updates.ai_suggested_owner = owner
        ? [owner.staff_first, owner.staff_last].filter(Boolean).join(' ').trim()
        : 'Unassigned';
    } else {
      updates.ai_spam_flag = spamFlag;
    }

    await trx('inquiry_info').where('inquiry_id', inquiryId).update(updates);
  });
  res.json({ inquiryId });
}));

app.post('/api/admin/crm/:inquiryId/mark-contacted', requireStaff, requireStaffRole(['Admin', 'Editor', 'Boss']), asyncRoute(async (req, res) => {
  // Record staff action only; the site does not send email in this endpoint.
  const inquiryId = positiveId(req.params.inquiryId, 'Inquiry ID');
  const inquiry = await db('inquiry_info')
    .where('inquiry_id', inquiryId)
    .first('inquiry_id', 'crm_record_status');
  if (!inquiry) throw errorWithStatus('Inquiry not found.', 404);
  await db('inquiry_info')
    .where('inquiry_id', inquiryId)
    .update({
      crm_record_status: inquiry.crm_record_status === 'New' ? 'Contacted' : inquiry.crm_record_status,
      last_staff_response_timestamp: new Date(),
    });
  res.json({ inquiryId });
}));

app.post('/api/admin/crm/:inquiryId/draft-reply', requireStaff, requireStaffRole(['Admin', 'Editor', 'Viewer', 'Boss']), asyncRoute(async (req, res) => {
  // AI output is a draft and is returned to an authenticated staff user for human review.
  if (!bedrockService.isEnabled()) {
    return res.status(503).json({ error: 'AI reply drafting is not enabled. Configure Amazon Bedrock first.' });
  }
  const inquiryId = positiveId(req.params.inquiryId, 'Inquiry ID');
  const inquiry = await db('inquiry_info as i')
    .join('submitters as s', 's.submitter_id', 'i.submitter_id')
    .select(
      'i.inquiry_id',
      'i.submitter_id',
      'i.inquiry_type',
      'i.inquiry_message',
      'i.country',
      'i.state',
      'i.giving_range',
      's.submitter_first_name'
    )
    .where('i.inquiry_id', inquiryId)
    .first();
  if (!inquiry) throw errorWithStatus('Inquiry not found.', 404);

  const [organizations, pillarRows, supportRows] = await Promise.all([
    db('submitter_organization')
      .where('submitter_id', inquiry.submitter_id)
      .select('organization', 'role', 'university', 'program'),
    db('inquiry_pillar as ip')
      .join('pillars as p', 'p.pillar_id', 'ip.pillar_id')
      .where('ip.inquiry_id', inquiryId)
      .select('p.pillar_name'),
    db('inquiry_support as ins')
      .join('support_types as st', 'st.support_type_id', 'ins.support_type_id')
      .where('ins.inquiry_id', inquiryId)
      .select('st.support_type_name'),
  ]);
  const organizationDetails = organizations.map((item) =>
    [item.organization, item.role, item.university, item.program].filter(Boolean).join(' - ')
  );

  try {
    const draft = await bedrockService.draftInquiryReply({
      firstName: inquiry.submitter_first_name,
      inquiryType: inquiry.inquiry_type,
      organizations: organizationDetails,
      country: inquiry.country,
      state: inquiry.state,
      givingRange: inquiry.giving_range,
      pillars: pillarRows.map((row) => row.pillar_name),
      supportTypes: supportRows.map((row) => row.support_type_name),
      message: inquiry.inquiry_message,
    });
    res.json({ draft });
  } catch (error) {
    console.error(`Bedrock CRM reply draft failed for inquiry ${inquiryId}:`, error.name);
    res.status(503).json({ error: 'Amazon Bedrock could not generate a reply draft. Please try again later.' });
  }
}));

async function loadAccountabilityData() {
  const [fundingSummary, allocations, documents] = await Promise.all([
    db('funding')
      .count({ fundingCount: 'funding_id' })
      .sum({ totalAwarded: 'amount_awarded' })
      .first(),
    db('project_funding as pf')
      .join('projects as p', 'p.project_id', 'pf.project_id')
      .join('pillars as pillar', 'pillar.pillar_id', 'p.pillar_id')
      .select('p.project_id', 'p.project_name', 'p.project_description', 'pillar.pillar_id', 'pillar.pillar_name')
      .sum({ amountAllocated: 'pf.amount_allocated' })
      .groupBy('p.project_id', 'p.project_name', 'p.project_description', 'pillar.pillar_id', 'pillar.pillar_name')
      .orderBy([{ column: 'pillar.pillar_name' }, { column: 'p.project_name' }]),
    db('accountability_documents')
      .select('document_id', 'document_title', 'document_type', 'fiscal_year', 'published_date', 'public_url')
      .whereNotNull('public_url')
      .orderBy([{ column: 'fiscal_year', order: 'desc' }, { column: 'published_date', order: 'desc' }]),
  ]);
  const fundingCount = nullableNumber(fundingSummary.fundingCount, 'funding count');
  const totalAwarded = fundingSummary.totalAwarded === null || fundingSummary.totalAwarded === undefined
    ? 0
    : nullableNumber(fundingSummary.totalAwarded, 'total awarded funding');
  if (!Number.isSafeInteger(fundingCount) || fundingCount < 0) {
    throw new Error('The database returned an invalid funding count.');
  }

  return {
    fundingCount,
    totalAwarded,
    allocations: allocations.map((allocation) => ({
      projectId: Number(allocation.project_id),
      projectName: allocation.project_name,
      projectDescription: allocation.project_description,
      pillarId: Number(allocation.pillar_id),
      pillarName: allocation.pillar_name,
      amountAllocated: nullableNumber(allocation.amountAllocated, 'project allocation'),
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

// Project catalog route supplies current projects to staff interfaces.
app.get('/api/site-projects', requireStaff, requireStaffRole(['Admin', 'Editor', 'Viewer', 'Boss']), asyncRoute(async (req, res) => {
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

// Project-admin route groups include fields, entries, photos, consent records, and availability.
app.get('/api/admin/project-workspace', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
  res.set('Cache-Control', 'private, no-store');
  res.json(await loadAdminProjectWorkspace());
}));

app.patch('/api/admin/projects/:projectId', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
  // Basic project edit: validate names and pillar existence before writing.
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

app.patch('/api/admin/projects/:projectId/workspace', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
  // Full workspace save verifies the entry list has not changed while staff were editing.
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

app.patch('/api/admin/projects/:projectId/availability', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
  // Availability is publication eligibility, separate from the live Work page selection.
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

app.patch('/api/admin/project-entries/:entryId', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
  // Entry edits are normalized centrally so direct PATCH and workspace save share rules.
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
  // Consent changes invalidate public approval so changed metadata cannot remain implicitly trusted.
  await trx('project_photos')
    .where('photo_id', photoId)
    .update({ all_consent_recorded: false });
  await trx('project_review_status')
    .where('photo_id', photoId)
    .whereRaw("LOWER(BTRIM(review_status)) = 'approved'")
    .update({ review_status: 'Pending' });
}

app.patch('/api/admin/photos/:photoId/consent-summary', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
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

app.post('/api/admin/photos/:photoId/consents', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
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

app.patch('/api/admin/photos/:photoId/consents/:consentId', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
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

app.delete('/api/admin/photos/:photoId/consents/:consentId', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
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

app.get('/api/admin/photos/:photoId/image', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
  const photoId = Number(req.params.photoId);
  if (!Number.isSafeInteger(photoId) || photoId < 1) return res.sendStatus(404);

  const photo = await db('project_photos')
    .where('photo_id', photoId)
    .first('photo_name');
  if (!photo) return res.sendStatus(404);

  const storedPhoto = await photoStorage.getPhoto(photo.photo_name);
  return sendStoredPhoto(res, storedPhoto, 'private, no-store');
}));

app.post('/api/admin/photos/:photoId/review', requireStaff, requireProjectAdmin, asyncRoute(async (req, res) => {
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
    .first('all_consent_recorded');
  if (!photo) return res.status(404).json({ error: 'Project photo not found.' });
  if (status === 'Approved') {
    if (photo.all_consent_recorded !== true) {
      return res.status(409).json({ error: 'Consent must be recorded before approving this photo.' });
    }
  }

  await db('project_review_status')
    .insert({ photo_id: photoId, review_status: status })
    .onConflict('photo_id')
    .merge({ review_status: status });
  res.json({ photoId, reviewStatus: status });
}));

// CMS draft routes change no public content until a separate publish action succeeds.
app.post('/api/site-content/:pageKey/draft', requireStaff, requireStaffRole(['Admin', 'Editor', 'Boss']), validatePageKey, asyncRoute(async (req, res) => {
  const { draft } = req.body || {};
  if (!isContentObject(draft)) {
    return res.status(400).json({ error: 'Draft content must be a JSON object.' });
  }
  if (req.params.pageKey === 'contact') {
    const recipient = nullableRequestText(draft.formRecipient, 'Contact form recipient email', 254, false);
    if (!recipient || !isValidEmailAddress(recipient)) {
      return res.status(400).json({ error: 'Enter a valid contact form recipient email address.' });
    }
    draft.formRecipient = recipient.toLowerCase();
  }

  const savedDraft = await siteContentStore.updateSiteContent((content) => {
    content.drafts[req.params.pageKey] = draft;
    content.hasDraft[req.params.pageKey] = true;
    return content.drafts[req.params.pageKey];
  });
  res.json({ draft: savedDraft });
}));

app.post('/api/site-content/:pageKey/publish', requireStaff, requireStaffRole(['Admin', 'Boss']), validatePageKey, asyncRoute(async (req, res) => {
  const by = String(req.session.staff.name || req.session.staff.email || req.session.staff.username).slice(0, 100);

  if (req.params.pageKey === 'contact') {
    const siteContent = await siteContentStore.readSiteContent();
    const draft = siteContent.drafts.contact;
    if (siteContent.hasDraft.contact && draft && !isValidEmailAddress(draft.formRecipient)) {
      return res.status(400).json({ error: 'The contact form recipient email must be valid before publishing.' });
    }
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
      by,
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

app.post('/api/site-content/:pageKey/restore', requireStaff, requireStaffRole(['Admin', 'Boss']), validatePageKey, asyncRoute(async (req, res) => {
  const { index } = req.body || {};
  if (!Number.isInteger(index) || index < 0) {
    return res.status(400).json({ error: 'A valid version index is required.' });
  }

  const result = await siteContentStore.updateSiteContent((content) => {
    const history = content.versionHistory[req.params.pageKey] || [];
    const snapshot = history[index];
    if (!snapshot) throw errorWithStatus('That version was not found.', 404);

    history.unshift({
      ts: formatTimestamp(),
      by: String(req.session.staff.name || req.session.staff.email || req.session.staff.username).slice(0, 100),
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

const cognitoRegion = process.env.COGNITO_REGION || process.env.AWS_REGION;
const cognitoClientId = process.env.COGNITO_CLIENT_ID;
const cognitoClientSecret = process.env.COGNITO_CLIENT_SECRET;
const cognito = cognitoRegion ? new CognitoIdentityProviderClient({ region: cognitoRegion }) : null;
let cognitoJwtVerifier;
const cognitoChallenges = ['EMAIL_OTP', 'EMAIL_MFA', 'SMS_MFA', 'SOFTWARE_TOKEN_MFA', 'NEW_PASSWORD_REQUIRED'];
const cognitoMfaChallenges = ['EMAIL_OTP', 'EMAIL_MFA', 'SMS_MFA', 'SOFTWARE_TOKEN_MFA'];
// Mirror the current Cognito user-pool password policy; keep the login checklist in app.js aligned.
const staffPasswordPolicy = {
  minimumLength: 8,
  maximumLength: 256,
  requireUppercase: true,
  requireLowercase: true,
  requireNumbers: true,
  requireSymbols: true,
};
const cognitoSpecialPasswordCharacters = new Set([
  '^', '$', '*', '.', '[', ']', '{', '}', '(', ')', '?', '"', '!', '@', '#', '%', '&', '/', '\\',
  ',', '>', '<', "'", ':', ';', '|', '_', '~', '`', '=', '+', '-',
]);

function getStaffPasswordRequirementErrors(password) {
  const characters = Array.from(password);
  const errors = [];
  if (characters.length < staffPasswordPolicy.minimumLength) errors.push('at least 8 characters');
  if (characters.length > staffPasswordPolicy.maximumLength) errors.push('no more than 256 characters');
  if (staffPasswordPolicy.requireUppercase && !/[A-Z]/.test(password)) errors.push('an uppercase letter');
  if (staffPasswordPolicy.requireLowercase && !/[a-z]/.test(password)) errors.push('a lowercase letter');
  if (staffPasswordPolicy.requireNumbers && !/[0-9]/.test(password)) errors.push('a number');
  if (staffPasswordPolicy.requireSymbols && !characters.some((character, index) => (
    cognitoSpecialPasswordCharacters.has(character) ||
    (character === ' ' && index > 0 && index < characters.length - 1)
  ))) errors.push('a special character');
  return errors;
}

function getCognitoJwtVerifier() {
  const userPoolId = process.env.COGNITO_USER_POOL_ID;
  if (!cognitoRegion || !cognitoClientId || !userPoolId) return null;
  if (!cognitoJwtVerifier) {
    cognitoJwtVerifier = CognitoJwtVerifier.create({
      userPoolId,
      tokenUse: 'id',
      clientId: cognitoClientId,
    });
  }
  return cognitoJwtVerifier;
}

function cognitoSecretHash(username) {
  if (!cognitoClientSecret) return undefined;
  return crypto.createHmac('sha256', cognitoClientSecret).update(`${username}${cognitoClientId}`).digest('base64');
}

function requireStaff(req, res, next) {
  // API requests receive JSON 401s; page requests redirect to login and preserve the destination.
  if (!req.session.staff) {
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Please sign in to continue.' });
    return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
  }
  next();
}

const requireStaffManager = requireStaffRole(['Admin', 'Boss']);

// Lightweight in-process guard for the prototype. Use a shared rate limiter
// when deploying multiple app instances.
const authAttempts = new Map();
function limitAuthAttempts(req, res, next) {
  const key = req.ip;
  const now = Date.now();
  const attempts = (authAttempts.get(key) || []).filter((time) => now - time < 60_000);
  if (attempts.length >= 10) return res.status(429).json({ error: 'Too many sign-in attempts. Wait a minute and try again.' });
  attempts.push(now);
  authAttempts.set(key, attempts);
  next();
}

function requireCognito(res) {
  if (!cognito || !cognitoClientId || !process.env.COGNITO_USER_POOL_ID) {
    res.status(503).json({ error: 'Staff sign-in is not configured yet. Set COGNITO_REGION, COGNITO_USER_POOL_ID, and COGNITO_CLIENT_ID.' });
    return false;
  }
  return true;
}

app.post('/auth/login', limitAuthAttempts, async (req, res) => {
  // Cognito owns passwords and MFA; the server stores only a verified staff session.
  if (!requireCognito(res)) return;
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password || email.length > 254 || password.length > 1024) {
    return res.status(400).json({ error: 'Enter your staff email and password.' });
  }
  try {
    const result = await cognito.send(new InitiateAuthCommand({
      ClientId: cognitoClientId,
      AuthFlow: 'USER_PASSWORD_AUTH',
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
        ...(cognitoSecretHash(email) ? { SECRET_HASH: cognitoSecretHash(email) } : {}),
      },
    }));
    if (result.ChallengeName) {
      if (!cognitoChallenges.includes(result.ChallengeName)) {
        return res.status(409).json({
          error: `Cognito requested an unsupported sign-in challenge (${result.ChallengeName}).`,
        });
      }
      req.session.cognitoChallenge = {
        name: result.ChallengeName,
        session: result.Session,
        username: result.ChallengeParameters?.USERNAME ||
          result.ChallengeParameters?.USER_ID_FOR_SRP || email,
      };
      return res.json({ challenge: result.ChallengeName });
    }
    return await finishCognitoLogin(req, res, result.AuthenticationResult);
  } catch (error) {
    console.error('Cognito sign-in failed:', {
      name: error.name,
      statusCode: error.$metadata?.httpStatusCode,
    });
    if (['CredentialsProviderError', 'TokenProviderError'].includes(error.name)) {
      return res.status(503).json({
        error: 'Cognito user sign-in unexpectedly requested AWS credentials. Confirm the hosted app is running the public USER_PASSWORD_AUTH flow.',
      });
    }
    if (['NotAuthorizedException', 'UserNotFoundException'].includes(error.name)) {
      return res.status(401).json({
        error: 'Cognito could not authenticate these credentials. Verify the email and password; if they are correct, check the configured pool and app-client secret.',
      });
    }
    if (error.name === 'UserNotConfirmedException') {
      return res.status(401).json({ error: 'This Cognito account is not confirmed yet. Ask the Boss to check its account status.' });
    }
    if (error.name === 'PasswordResetRequiredException') {
      return res.status(401).json({ error: 'Cognito requires a password reset for this account before sign-in.' });
    }
    if (error.name === 'AccessDeniedException') {
      return res.status(503).json({ error: 'Cognito rejected the user sign-in request. Check the user-pool app-client settings.' });
    }
    if (error.name === 'ResourceNotFoundException') {
      return res.status(503).json({ error: 'Cognito could not find the configured user pool or app client. Check their IDs and region.' });
    }
    if (['InvalidParameterException', 'OperationNotAllowedException'].includes(error.name)) {
      return res.status(503).json({ error: 'Enable USER_PASSWORD_AUTH for this Cognito app client and retry.' });
    }
    if (error.name === 'TooManyRequestsException') {
      return res.status(429).json({ error: 'Cognito is rate-limiting sign-in attempts. Wait briefly, then try again.' });
    }
    return res.status(502).json({ error: 'Cognito could not start sign-in. Check the server log for the AWS error name, then retry.' });
  }
});

app.post('/auth/challenge', limitAuthAttempts, async (req, res) => {
  // MFA/new-password challenges use a short-lived session challenge instead of frontend state.
  if (!requireCognito(res)) return;
  const pending = req.session.cognitoChallenge;
  const code = String(req.body.code || '').replace(/\s/g, '');
  const newPassword = String(req.body.newPassword || '');
  if (!pending || !cognitoChallenges.includes(pending.name)) {
    return res.status(400).json({ error: 'Your sign-in challenge expired. Start again.' });
  }
  if (cognitoMfaChallenges.includes(pending.name) && !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter the six-digit code from your MFA method.' });
  }
  if (pending.name === 'NEW_PASSWORD_REQUIRED') {
    const requirementErrors = getStaffPasswordRequirementErrors(newPassword);
    if (requirementErrors.length) {
      return res.status(400).json({
        error: `Your password must have at least 8 characters, include an uppercase letter, a lowercase letter, a number, and a special character, and be no longer than 256 characters. Missing: ${requirementErrors.join(', ')}.`,
      });
    }
  }
  try {
    const challengeResponses = { USERNAME: pending.username };
    const secretHash = cognitoSecretHash(pending.username);
    if (secretHash) challengeResponses.SECRET_HASH = secretHash;
    if (pending.name === 'NEW_PASSWORD_REQUIRED') challengeResponses.NEW_PASSWORD = newPassword;
    else {
      const codeResponseNames = {
        EMAIL_OTP: 'EMAIL_OTP_CODE',
        EMAIL_MFA: 'EMAIL_MFA_CODE',
        SMS_MFA: 'SMS_MFA_CODE',
        SOFTWARE_TOKEN_MFA: 'SOFTWARE_TOKEN_MFA_CODE',
      };
      challengeResponses[codeResponseNames[pending.name]] = code;
    }
    const result = await cognito.send(new RespondToAuthChallengeCommand({
      ClientId: cognitoClientId,
      ChallengeName: pending.name,
      Session: pending.session,
      ChallengeResponses: challengeResponses,
    }));
    if (result.ChallengeName) {
      if (!cognitoChallenges.includes(result.ChallengeName)) {
        delete req.session.cognitoChallenge;
        return res.status(409).json({
          error: `Cognito requested an unsupported follow-up challenge (${result.ChallengeName}).`,
        });
      }
      req.session.cognitoChallenge = {
        ...pending,
        name: result.ChallengeName,
        session: result.Session,
        username: result.ChallengeParameters?.USERNAME || pending.username,
      };
      return res.json({ challenge: result.ChallengeName });
    }
    return await finishCognitoLogin(req, res, result.AuthenticationResult);
  } catch (error) {
    console.error('Cognito challenge failed:', {
      name: error.name,
      statusCode: error.$metadata?.httpStatusCode,
    });
    if (['CredentialsProviderError', 'TokenProviderError'].includes(error.name)) {
      return res.status(503).json({
        error: 'Cognito user MFA unexpectedly requested AWS credentials. Confirm the hosted app is running the public user-auth flow.',
      });
    }
    if (['CodeMismatchException', 'ExpiredCodeException'].includes(error.name)) {
      return res.status(401).json({ error: 'That MFA code is invalid or expired. Check the latest code and try again.' });
    }
    if (error.name === 'NotAuthorizedException') {
      return res.status(401).json({ error: 'Cognito rejected the MFA response. Restart sign-in and use the latest email code.' });
    }
    if (['ResourceNotFoundException', 'InvalidParameterException'].includes(error.name)) {
      return res.status(503).json({ error: 'Cognito rejected the configured pool or MFA settings. Check the server Cognito configuration.' });
    }
    return res.status(502).json({ error: 'Cognito could not complete MFA. Check the server log for the AWS error name, then retry.' });
  }
});

async function finishCognitoLogin(req, res, authentication) {
  // Verify the ID token cryptographically before authorizing any staff role or page.
  if (!authentication?.IdToken) return res.status(401).json({ error: 'Cognito did not complete sign-in.' });
  let verifier;
  try {
    verifier = getCognitoJwtVerifier();
  } catch (error) {
    console.error('Cognito ID token verifier configuration failed:', error.name);
    return res.status(503).json({ error: 'Staff sign-in verification is misconfigured. Check the Cognito pool, client, and region settings.' });
  }
  if (!verifier) {
    return res.status(503).json({ error: 'Staff sign-in verification is not configured. Set COGNITO_REGION, COGNITO_USER_POOL_ID, and COGNITO_CLIENT_ID.' });
  }
  let claims;
  try {
    claims = await verifier.verify(authentication.IdToken);
  } catch (error) {
    console.error('Cognito ID token verification failed:', error.name);
    const invalidToken = String(error.name || '').startsWith('Jwt');
    return res.status(invalidToken ? 401 : 503).json({
      error: invalidToken
        ? 'Cognito returned an invalid sign-in token. Restart sign-in and try again.'
        : 'Unable to verify the Cognito sign-in right now. Please try again shortly.',
    });
  }
  const cognitoGroups = Array.isArray(claims['cognito:groups']) ? claims['cognito:groups'].map((group) => String(group).toLowerCase()) : [];
  const email = String(claims.email || claims['cognito:username'] || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return res.status(403).json({
      error: 'This Cognito account does not have a valid staff email address.',
    });
  }
  let staffRecord;
  try {
    staffRecord = await db('staff').whereRaw('LOWER(staff_email) = ?', [email]).first();
    if (!staffRecord || staffRecord.staff_role == null || String(staffRecord.staff_role).trim() === '') {
      const legacyRole = getRoleFromGroups(cognitoGroups);
      if (!legacyRole) {
        return res.status(403).json({
          error: 'This account has no staff-table role. Ask the Boss to add or link your staff record.',
        });
      }

      if (!staffRecord) {
        const name = String(claims.name || '').trim().split(/\s+/);
        const newStaffRecord = {
          staff_email: email,
          staff_first: name.shift() || email,
          staff_last: name.join(' '),
          staff_password_hash: 'COGNITO_MANAGED',
          staff_role: normalizeStaffRole(legacyRole),
        };
        try {
          await db('staff').insert(newStaffRecord);
        } catch (error) {
          if (error.code !== '23505') throw error;
        }
      } else {
        await db('staff')
          .where('staff_id', staffRecord.staff_id)
          .where((query) => query.whereNull('staff_role').orWhere('staff_role', ''))
          .update({ staff_role: normalizeStaffRole(legacyRole) });
      }
      staffRecord = await db('staff').whereRaw('LOWER(staff_email) = ?', [email]).first();
      if (!staffRecord) throw new Error('The staff record could not be found after linking.');
    }
  } catch (error) {
    console.error('Staff access lookup failed:', {
      name: error.name,
      code: error.code,
      message: error.message,
    });
    return res.status(503).json({ error: 'Unable to verify your staff access right now. Please try again shortly.' });
  }
  const role = normalizeStaffRole(staffRecord?.staff_role);
  if (role === 'Field Officer') {
    return res.status(403).json({ error: 'Field Officer records do not have access to the staff website.' });
  }
  if (!role) {
    return res.status(403).json({
      error: 'Your staff record does not have a valid role. Ask the Boss to update your staff record.',
    });
  }
  const staffName = [staffRecord.staff_first, staffRecord.staff_last].filter(Boolean).join(' ').trim();
  req.session.regenerate((error) => {
    if (error) return res.status(500).json({ error: 'Unable to start a secure session.' });
    req.session.staff = {
      sub: claims.sub,
      username: claims['cognito:username'] || claims.email || claims.sub,
      email,
      name: staffName || claims.name || email,
      role,
    };
    res.json({ staff: req.session.staff });
  });
}

app.get('/auth/me', (req, res) => res.json({ staff: req.session.staff || null }));
app.post('/auth/logout', (req, res) => {
  req.session.destroy(() => {
    res.clearCookie('srca.sid', { httpOnly: true, secure: isProduction, sameSite: 'lax' });
    res.status(204).end();
  });
});

const assignableStaffRoles = ['Admin', 'Editor', 'Field Officer', 'Viewer'];
const staffRoleGroups = ['boss', 'admin', 'editor', 'viewer'];

function getRoleFromGroups(groups) {
  return staffRoleGroups.find((candidate) => groups.includes(candidate));
}

function normalizeStaffRole(role) {
  const normalizedRole = String(role || '').trim().toLowerCase();
  const roles = ['admin', 'boss', 'editor', 'field officer', 'viewer'];
  return roles.includes(normalizedRole)
    ? normalizedRole.split(' ').map((part) => part[0].toUpperCase() + part.slice(1)).join(' ')
    : null;
}

function adminCanManageStaffRole(targetRole) {
  return !['Admin', 'Boss'].includes(normalizeStaffRole(targetRole));
}

function splitStaffName(name) {
  const parts = String(name || '').trim().split(/\s+/).filter(Boolean);
  return { first: parts.shift() || '', last: parts.join(' ') };
}

function getStaffPoolId(res) {
  if (!requireCognito(res)) return null;
  return process.env.COGNITO_USER_POOL_ID;
}

app.get('/api/admin/staff', requireStaff, requireStaffManager, async (req, res) => {
  const userPoolId = getStaffPoolId(res);
  if (!userPoolId) return;
  let staffRecords;
  try {
    staffRecords = await db('staff')
      .select('staff_email', 'staff_first', 'staff_last', 'staff_role');
  } catch (error) {
    console.error('Staff database list failed:', {
      name: error.name,
      code: error.code,
      message: error.message,
    });
    return res.status(500).json({ error: 'Unable to load staff records from the database.' });
  }

  const users = [];
  let cognitoStatusAvailable = true;
  let warning = '';
  try {
    let paginationToken;
    do {
      const page = await cognito.send(new ListUsersCommand({
        UserPoolId: userPoolId,
        Limit: 60,
        PaginationToken: paginationToken,
      }));
      users.push(...(page.Users || []));
      paginationToken = page.PaginationToken;
    } while (paginationToken);
  } catch (error) {
    console.error('Staff list failed:', {
      name: error.name,
      code: error.code,
      message: error.message,
    });
    cognitoStatusAvailable = false;
    warning = ['CredentialsProviderError', 'TokenProviderError'].includes(error.name)
      ? 'Staff records loaded, but AWS credentials are unavailable. Configure AWS credentials to load Cognito status or manage site accounts.'
      : 'Staff records loaded, but Cognito status could not be checked. Review the server log and Cognito permissions.';
  }

  const cognitoUsersByEmail = new Map(users.map((user) => {
    const attributes = Object.fromEntries((user.Attributes || []).map(({ Name, Value }) => [Name, Value]));
    const email = String(attributes.email || user.Username || '').trim().toLowerCase();
    return [email, {
      username: user.Username,
      email,
      enabled: Boolean(user.Enabled),
      status: user.UserStatus,
    }];
  }));
  const staff = staffRecords.map((record) => {
    const email = String(record.staff_email || '').trim().toLowerCase();
    const cognitoUser = cognitoUsersByEmail.get(email);
    const role = normalizeStaffRole(record.staff_role);
    return {
      username: cognitoUser?.username || email,
      email,
      name: [record.staff_first, record.staff_last].filter(Boolean).join(' ').trim(),
      role: role?.toLowerCase() || '',
      noSiteAccess: role === 'Field Officer',
      enabled: cognitoStatusAvailable ? Boolean(cognitoUser?.enabled) : null,
      status: !cognitoStatusAvailable ? 'COGNITO_STATUS_UNAVAILABLE' : cognitoUser?.status || 'NO_COGNITO_ACCOUNT',
      cognitoLinked: cognitoStatusAvailable ? Boolean(cognitoUser) : null,
      cognitoStatusAvailable,
    };
  });
  staff.sort((a, b) => a.email.localeCompare(b.email));
  res.json({ staff, cognitoStatusAvailable, warning });
});

app.post('/api/admin/staff', requireStaff, requireStaffManager, async (req, res) => {
  const userPoolId = getStaffPoolId(res);
  if (!userPoolId) return;
  const email = String(req.body.email || '').trim().toLowerCase();
  const name = String(req.body.name || '').trim();
  const role = normalizeStaffRole(req.body.role);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: 'Enter a valid staff email address.' });
  }
  if (!name || name.length > 100) return res.status(400).json({ error: 'Enter a name up to 100 characters.' });
  if (!assignableStaffRoles.includes(role)) return res.status(400).json({ error: 'Choose Admin, Editor, Field Officer, or Viewer.' });
  if (req.session.staff.role === 'Admin' && role === 'Admin') {
    return res.status(403).json({ error: 'Only the Boss can assign the Admin role.' });
  }
  const { first, last } = splitStaffName(name);
  let existingRecord;
  try {
    existingRecord = await db('staff').whereRaw('LOWER(staff_email) = ?', [email]).first('staff_id');
  } catch (error) {
    console.error('Staff record lookup before create failed:', error.name);
    return res.status(500).json({ error: 'Unable to check whether this staff record already exists.' });
  }
  if (existingRecord) return res.status(409).json({ error: 'A staff-table record already uses that email.' });

  if (role === 'Field Officer') {
    try {
      await db('staff').insert({
        staff_email: email,
        staff_first: first,
        staff_last: last,
        staff_password_hash: 'NO_SITE_ACCESS',
        staff_role: role,
      });
    } catch (error) {
      console.error('Field Officer staff record create failed:', error.name);
      const duplicate = error.code === '23505';
      return res.status(duplicate ? 409 : 500).json({
        error: duplicate ? 'A staff-table record already uses that email.' : 'Unable to save the Field Officer staff record.',
      });
    }
    return res.status(201).json({ message: 'Field Officer record created without a site account.' });
  }

  let cognitoUsername;
  try {
    const created = await cognito.send(new AdminCreateUserCommand({
      UserPoolId: userPoolId,
      Username: email,
      UserAttributes: [
        { Name: 'email', Value: email },
        { Name: 'email_verified', Value: 'true' },
        { Name: 'name', Value: name },
      ],
      DesiredDeliveryMediums: ['EMAIL'],
    }));
    cognitoUsername = created.User?.Username || email;
  } catch (error) {
    console.error('Cognito staff create failed:', error.name);
    const status = ['UsernameExistsException', 'AliasExistsException'].includes(error.name) ? 409 : 500;
    res.status(status).json({ error: status === 409 ? 'A Cognito account already uses that email.' : 'Unable to create the Cognito staff account.' });
    return;
  }

  try {
    await db('staff').insert({
      staff_email: email,
      staff_first: first,
      staff_last: last,
      staff_password_hash: 'COGNITO_MANAGED',
      staff_role: role,
    });
  } catch (error) {
    console.error('Staff record create failed:', error.name);
    try {
      await cognito.send(new AdminDeleteUserCommand({
        UserPoolId: userPoolId,
        Username: cognitoUsername,
      }));
    } catch (cleanupError) {
      console.error('Cognito account rollback failed after staff record create failure:', cleanupError.name);
      return res.status(500).json({
        error: 'The Cognito account was created but the staff record could not be saved or rolled back. Contact the system administrator.',
      });
    }
    const duplicate = error.code === '23505';
    return res.status(duplicate ? 409 : 500).json({
      error: duplicate
        ? 'A staff-table record already uses that email. The new Cognito account was removed.'
        : 'Unable to save the staff record. The new Cognito account was removed.',
    });
  }
  res.status(201).json({ message: 'Staff record created and Cognito invitation sent.' });
});

app.post('/api/admin/staff/:username/resend-invitation', requireStaff, requireStaffManager, async (req, res) => {
  const userPoolId = getStaffPoolId(res);
  if (!userPoolId) return;
  const username = String(req.params.username || '');
  try {
    const user = await cognito.send(new AdminGetUserCommand({ UserPoolId: userPoolId, Username: username }));
    const email = user.UserAttributes?.find((attribute) => attribute.Name === 'email')?.Value;
    if (!email) return res.status(400).json({ error: 'This account has no email address for its invitation.' });
    const staffRecord = await db('staff').whereRaw('LOWER(staff_email) = ?', [email.trim().toLowerCase()]).first('staff_role');
    if (!staffRecord) return res.status(404).json({ error: 'No staff-table record is linked to this Cognito account.' });
    if (req.session.staff.role === 'Admin' && !adminCanManageStaffRole(staffRecord.staff_role)) {
      return res.status(403).json({ error: 'Admins cannot manage existing Admin or Boss accounts.' });
    }
    if (user.UserStatus !== 'FORCE_CHANGE_PASSWORD') {
      return res.status(409).json({ error: 'This account has already completed its first sign-in.' });
    }
    await cognito.send(new AdminCreateUserCommand({
      UserPoolId: userPoolId,
      Username: email,
      MessageAction: 'RESEND',
      DesiredDeliveryMediums: ['EMAIL'],
    }));
    res.json({ message: 'A new invitation was sent to the staff email address.' });
  } catch (error) {
    console.error('Cognito invitation resend failed:', { name: error.name, message: error.message, reasonCode: error.reasonCode });
    if (error.name === 'CodeDeliveryFailureException') {
      return res.status(502).json({ error: 'Cognito could not deliver the invitation. Verify the recipient in SES or enable SES production access.' });
    }
    res.status(500).json({ error: 'Unable to resend the Cognito invitation. Check the npm start terminal for Cognito’s error details.' });
  }
});

app.patch('/api/admin/staff/:username', requireStaff, requireStaffManager, async (req, res) => {
  const userPoolId = getStaffPoolId(res);
  if (!userPoolId) return;
  const username = String(req.params.username || '');
  const name = req.body.name == null ? undefined : String(req.body.name).trim();
  const role = req.body.role == null ? undefined : normalizeStaffRole(req.body.role);
  const enabled = req.body.enabled;
  const actorRole = normalizeStaffRole(req.session.staff.role);
  if (!username || username.length > 128) return res.status(400).json({ error: 'Invalid staff account.' });
  if (name !== undefined && (!name || name.length > 100)) return res.status(400).json({ error: 'Enter a name up to 100 characters.' });
  if (role !== undefined && (!role || !assignableStaffRoles.includes(role))) return res.status(400).json({ error: 'Choose Admin, Editor, Field Officer, or Viewer. The Boss role cannot be changed here.' });
  if (actorRole === 'Admin' && role === 'Admin') {
    return res.status(403).json({ error: 'Only the Boss can assign the Admin role.' });
  }
  if (enabled !== undefined && typeof enabled !== 'boolean') return res.status(400).json({ error: 'Account status must be enabled or disabled.' });
  const isSelf = username === req.session.staff.username || username === req.session.staff.email || username === req.session.staff.sub;
  if (isSelf && enabled === false) return res.status(400).json({ error: 'The boss account cannot disable itself.' });
  try {
    let user;
    let email;
    try {
      user = await cognito.send(new AdminGetUserCommand({ UserPoolId: userPoolId, Username: username }));
      email = String(user.UserAttributes?.find((attribute) => attribute.Name === 'email')?.Value || '').trim().toLowerCase();
    } catch (error) {
      if (error.name !== 'UserNotFoundException') throw error;
      email = username.trim().toLowerCase();
    }
    if (!email) return res.status(404).json({ error: 'This account has no matching staff email.' });
    const staffRecord = await db('staff').whereRaw('LOWER(staff_email) = ?', [email]).first();
    if (!staffRecord) return res.status(404).json({ error: 'No staff-table record is linked to this Cognito account.' });
    if (actorRole === 'Admin' && !adminCanManageStaffRole(staffRecord.staff_role)) {
      return res.status(403).json({ error: 'Admins cannot edit or disable existing Admin or Boss accounts.' });
    }
    const updatedRole = role === undefined ? normalizeStaffRole(staffRecord.staff_role) : role;
    if (normalizeStaffRole(staffRecord.staff_role) === 'Boss' && role !== undefined) {
      return res.status(400).json({ error: 'The Boss role cannot be changed here.' });
    }
    if (enabled !== undefined && !user) return res.status(400).json({ error: 'This staff record has no Cognito account to enable or disable.' });
    if (updatedRole === 'Field Officer' && enabled === true) {
      return res.status(400).json({ error: 'Field Officers cannot have a Cognito site account enabled.' });
    }

    if (name !== undefined && user) {
      await cognito.send(new AdminUpdateUserAttributesCommand({
        UserPoolId: userPoolId,
        Username: username,
        UserAttributes: [{ Name: 'name', Value: name }],
      }));
    }

    const staffName = name === undefined ? undefined : splitStaffName(name);
    const updates = {};
    if (staffName) {
      updates.staff_first = staffName.first;
      updates.staff_last = staffName.last;
    }
    if (role !== undefined) updates.staff_role = role;
    if (Object.keys(updates).length) await db('staff').where('staff_id', staffRecord.staff_id).update(updates);

    if (enabled === true) await cognito.send(new AdminEnableUserCommand({ UserPoolId: userPoolId, Username: username }));
    if (enabled === false) await cognito.send(new AdminDisableUserCommand({ UserPoolId: userPoolId, Username: username }));
    if (updatedRole === 'Field Officer' && user?.Enabled && enabled !== false) {
      await cognito.send(new AdminDisableUserCommand({ UserPoolId: userPoolId, Username: username }));
    }
    res.json({ message: updatedRole === 'Field Officer' ? 'Staff record updated; Field Officer site access is disabled.' : 'Staff record updated.' });
  } catch (error) {
    console.error('Staff record update failed:', error.name);
    res.status(500).json({ error: 'Unable to update the staff record and Cognito account. Refresh and verify the current values.' });
  }
});

app.use(asyncRoute(async (req, res, next) => {
  // Load shared page data once before rendering public/admin routes.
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
  // Route table keeps public, login, and role-gated views in one declarative map.
  { path: '/', view: 'index', title: 'Home', mode: 'public', page: 'home' },
  { path: '/about', view: 'public/about', title: 'About', mode: 'public', page: 'about' },
  { path: '/work', view: 'public/work', title: 'Our Work', mode: 'public', page: 'work' },
  { path: '/impact-map', view: 'public/impact-map', title: 'Impact Map', mode: 'public', page: 'map' },
  { path: '/businesses', view: 'public/businesses', title: 'Businesses', mode: 'public', page: 'businesses' },
  { path: '/accountability', view: 'public/accountability', title: 'Accountability', mode: 'public', page: 'accountability' },
  { path: '/get-involved', view: 'public/get-involved', title: 'Get Involved', mode: 'public', page: 'involved' },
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
  { path: '/admin/site/contact', view: 'admin/site-contact', title: 'Edit Contact', mode: 'admin', page: 'edit-contact' },
  { path: '/admin/field-review', view: 'admin/field-review', title: 'Field Review', mode: 'admin', page: 'field' },
  { path: '/admin/ai-donor-updates', view: 'admin/ai-donor-updates', title: 'AI Donor Updates', mode: 'admin', page: 'ai-updates' },
  { path: '/admin/staff', view: 'admin/staff', title: 'Staff Accounts', mode: 'admin', page: 'staff', staffManagerOnly: true },
];

pageRoutes.forEach(({ path: routePath, view, title, mode, page, staffManagerOnly }) => {
  // Filter embedded projects and accountability allocations against publication/availability flags.
  app.get(routePath, ...(mode === 'admin' ? [requireStaff, ...(staffManagerOnly ? [requireStaffManager] : [])] : []), (req, res) => {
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
      siteContentJson: serializeForHtml(getClientSiteContent(res.locals.siteContent, mode === 'admin')),
      siteProjectsJson: serializeForHtml(publicProjects),
      accountabilityDataJson: serializeForHtml(publicAccountabilityData),
      staffUser: req.session.staff || null,
    });
  });
});

app.get('/admin/photo-review', (req, res) => res.redirect('/admin/field-review'));

app.use((error, req, res, next) => {
  // Convert internal errors into consistent API JSON or a safe non-API page response.
  const statusCode = Number.isInteger(error.statusCode) ? error.statusCode : 500;
  console.error(`Request failed for ${req.method} ${req.path}:`, error.message);
  if (req.path.startsWith('/api/') || req.path.startsWith('/field/api/')) {
    const failureMessage = req.path.startsWith('/field/api/')
      ? 'Unable to sync or load field app data.'
      : req.path.startsWith('/api/admin/')
      ? req.path.startsWith('/api/admin/crm')
        ? req.method === 'GET' ? 'Unable to load CRM data.' : 'Unable to update CRM data.'
        : req.method === 'GET' ? 'Unable to load admin project data.' : 'Unable to update admin project data.'
      : req.path === '/api/public/inquiries'
        ? 'Unable to submit inquiry.'
      : req.path === '/api/public/contact-messages'
        ? 'Unable to send contact email.'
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

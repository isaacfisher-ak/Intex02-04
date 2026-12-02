const express = require('express');
const session = require('express-session');
const path = require('path');
const crypto = require('crypto');
const {
  AdminAddUserToGroupCommand,
  AdminCreateUserCommand,
  AdminDisableUserCommand,
  AdminEnableUserCommand,
  AdminGetUserCommand,
  AdminListGroupsForUserCommand,
  AdminInitiateAuthCommand,
  AdminRemoveUserFromGroupCommand,
  AdminRespondToAuthChallengeCommand,
  AdminUpdateUserAttributesCommand,
  ListUsersCommand,
  CognitoIdentityProviderClient,
} = require('@aws-sdk/client-cognito-identity-provider');
const db = require('./db');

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
app.use(express.json({ limit: '16kb' }));
app.use(express.static(path.join(__dirname, 'public')));
app.get('/health', (req, res) => res.status(200).json({ status: 'ok' }));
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

const cognitoRegion = process.env.COGNITO_REGION || process.env.AWS_REGION;
const cognitoClientId = process.env.COGNITO_CLIENT_ID;
const cognitoClientSecret = process.env.COGNITO_CLIENT_SECRET;
const cognito = cognitoRegion ? new CognitoIdentityProviderClient({ region: cognitoRegion }) : null;

function cognitoSecretHash(username) {
  if (!cognitoClientSecret) return undefined;
  return crypto.createHmac('sha256', cognitoClientSecret).update(`${username}${cognitoClientId}`).digest('base64');
}

async function requireStaff(req, res, next) {
  if (!req.session.staff) {
    if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Please sign in to continue.' });
    return res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
  }
  const userPoolId = getStaffPoolId(res);
  if (!userPoolId) return;
  try {
    const user = await cognito.send(new AdminGetUserCommand({
      UserPoolId: userPoolId,
      Username: req.session.staff.username,
    }));
    if (!user.Enabled) {
      req.session.destroy(() => {});
      if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'This staff account is disabled.' });
      return res.redirect('/login');
    }
    const groups = await getUserGroups(userPoolId, req.session.staff.username);
    const role = getRoleFromGroups(groups);
    req.session.staff.role = role[0].toUpperCase() + role.slice(1);
    return next();
  } catch (error) {
    if (error.name === 'UserNotFoundException') {
      req.session.destroy(() => {});
      if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'This staff account no longer exists.' });
      return res.redirect('/login');
    }
    console.error('Cognito staff authorization failed:', error.name);
    if (req.path.startsWith('/api/')) return res.status(503).json({ error: 'Unable to verify staff access right now.' });
    return res.status(503).send('Unable to verify staff access right now. Please try again shortly.');
  }
}

function requireBoss(req, res, next) {
  if (String(req.session.staff?.role || '').toLowerCase() === 'boss') return next();
  if (req.path.startsWith('/api/')) return res.status(403).json({ error: 'Only the boss account can manage staff.' });
  res.status(403).send('Only the boss account can manage staff.');
}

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
  if (!requireCognito(res)) return;
  const email = String(req.body.email || '').trim().toLowerCase();
  const password = String(req.body.password || '');
  if (!email || !password || email.length > 254 || password.length > 1024) {
    return res.status(400).json({ error: 'Enter your staff email and password.' });
  }
  try {
    const result = await cognito.send(new AdminInitiateAuthCommand({
      UserPoolId: process.env.COGNITO_USER_POOL_ID,
      ClientId: cognitoClientId,
      AuthFlow: 'ADMIN_USER_PASSWORD_AUTH',
      AuthParameters: {
        USERNAME: email,
        PASSWORD: password,
        ...(cognitoSecretHash(email) ? { SECRET_HASH: cognitoSecretHash(email) } : {}),
      },
    }));
    if (result.ChallengeName) {
      req.session.cognitoChallenge = {
        name: result.ChallengeName,
        session: result.Session,
        username: result.ChallengeParameters?.USER_ID_FOR_SRP || email,
      };
      return res.json({ challenge: result.ChallengeName });
    }
    return finishCognitoLogin(req, res, result.AuthenticationResult);
  } catch (error) {
    console.error('Cognito sign-in failed:', error.name);
    return res.status(401).json({ error: 'Sign-in failed. Check your credentials and try again.' });
  }
});

app.post('/auth/challenge', limitAuthAttempts, async (req, res) => {
  if (!requireCognito(res)) return;
  const pending = req.session.cognitoChallenge;
  const code = String(req.body.code || '').replace(/\s/g, '');
  const newPassword = String(req.body.newPassword || '');
  if (!pending || !['EMAIL_OTP', 'EMAIL_MFA', 'NEW_PASSWORD_REQUIRED'].includes(pending.name)) {
    return res.status(400).json({ error: 'Your sign-in challenge expired. Start again.' });
  }
  if (['EMAIL_OTP', 'EMAIL_MFA'].includes(pending.name) && !/^\d{6}$/.test(code)) {
    return res.status(400).json({ error: 'Enter the six-digit email code from Cognito.' });
  }
  if (pending.name === 'NEW_PASSWORD_REQUIRED' && (newPassword.length < 8 || newPassword.length > 1024)) {
    return res.status(400).json({ error: 'Choose a password with at least 8 characters.' });
  }
  try {
    const challengeResponses = { USERNAME: pending.username };
    const secretHash = cognitoSecretHash(pending.username);
    if (secretHash) challengeResponses.SECRET_HASH = secretHash;
    if (pending.name === 'NEW_PASSWORD_REQUIRED') challengeResponses.NEW_PASSWORD = newPassword;
    else challengeResponses[pending.name === 'EMAIL_MFA' ? 'EMAIL_MFA_CODE' : 'EMAIL_OTP_CODE'] = code;
    const result = await cognito.send(new AdminRespondToAuthChallengeCommand({
      UserPoolId: process.env.COGNITO_USER_POOL_ID,
      ClientId: cognitoClientId,
      ChallengeName: pending.name,
      Session: pending.session,
      ChallengeResponses: challengeResponses,
    }));
    if (result.ChallengeName) {
      req.session.cognitoChallenge = { ...pending, name: result.ChallengeName, session: result.Session };
      return res.json({ challenge: result.ChallengeName });
    }
    return finishCognitoLogin(req, res, result.AuthenticationResult);
  } catch (error) {
    console.error('Cognito challenge failed:', error.name);
    return res.status(401).json({ error: 'Cognito did not accept that response. Check it and try again.' });
  }
});

function finishCognitoLogin(req, res, authentication) {
  if (!authentication?.IdToken) return res.status(401).json({ error: 'Cognito did not complete sign-in.' });
  const claims = JSON.parse(Buffer.from(authentication.IdToken.split('.')[1], 'base64url').toString('utf8'));
  const cognitoGroups = Array.isArray(claims['cognito:groups']) ? claims['cognito:groups'].map((group) => String(group).toLowerCase()) : [];
  const role = ['boss', 'admin', 'editor', 'viewer'].find((candidate) => cognitoGroups.includes(candidate)) || 'viewer';
  req.session.regenerate((error) => {
    if (error) return res.status(500).json({ error: 'Unable to start a secure session.' });
    req.session.staff = {
      sub: claims.sub,
      username: claims['cognito:username'] || claims.email || claims.sub,
      email: claims.email || claims['cognito:username'],
      name: claims.name || claims.email || claims['cognito:username'],
      role: role[0].toUpperCase() + role.slice(1),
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

const staffRoles = ['viewer', 'editor', 'admin'];
const staffRoleGroups = [...staffRoles, 'boss'];

function getRoleFromGroups(groups) {
  return staffRoleGroups.find((candidate) => groups.includes(candidate)) || 'viewer';
}

function getStaffPoolId(res) {
  if (!requireCognito(res)) return null;
  return process.env.COGNITO_USER_POOL_ID;
}

async function getUserGroups(userPoolId, username) {
  const result = await cognito.send(new AdminListGroupsForUserCommand({
    UserPoolId: userPoolId,
    Username: username,
    Limit: 60,
  }));
  return (result.Groups || []).map((group) => String(group.GroupName || '').toLowerCase());
}

app.get('/api/admin/staff', requireStaff, requireBoss, async (req, res) => {
  const userPoolId = getStaffPoolId(res);
  if (!userPoolId) return;
  try {
    const users = [];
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

    const staff = await Promise.all(users.map(async (user) => {
      const attributes = Object.fromEntries((user.Attributes || []).map(({ Name, Value }) => [Name, Value]));
      const groups = await getUserGroups(userPoolId, user.Username);
      return {
        username: user.Username,
        email: attributes.email || user.Username,
        name: attributes.name || '',
        enabled: Boolean(user.Enabled),
        status: user.UserStatus,
        role: getRoleFromGroups(groups),
      };
    }));
    staff.sort((a, b) => a.email.localeCompare(b.email));
    res.json({ staff });
  } catch (error) {
    console.error('Cognito staff list failed:', error.name);
    res.status(500).json({ error: 'Unable to load staff from Cognito.' });
  }
});

app.post('/api/admin/staff', requireStaff, requireBoss, async (req, res) => {
  const userPoolId = getStaffPoolId(res);
  if (!userPoolId) return;
  const email = String(req.body.email || '').trim().toLowerCase();
  const name = String(req.body.name || '').trim();
  const role = String(req.body.role || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return res.status(400).json({ error: 'Enter a valid staff email address.' });
  }
  if (!name || name.length > 100) return res.status(400).json({ error: 'Enter a name up to 100 characters.' });
  if (!staffRoles.includes(role)) return res.status(400).json({ error: 'Choose viewer, editor, or admin.' });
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
    await cognito.send(new AdminAddUserToGroupCommand({
      UserPoolId: userPoolId,
      Username: created.User.Username,
      GroupName: role,
    }));
    res.status(201).json({ message: 'Staff account created. Cognito will email the invitation.' });
  } catch (error) {
    console.error('Cognito staff create failed:', error.name);
    const status = ['UsernameExistsException', 'AliasExistsException'].includes(error.name) ? 409 : 500;
    res.status(status).json({ error: status === 409 ? 'A Cognito account already uses that email.' : 'Unable to create the Cognito staff account.' });
  }
});

app.post('/api/admin/staff/:username/resend-invitation', requireStaff, requireBoss, async (req, res) => {
  const userPoolId = getStaffPoolId(res);
  if (!userPoolId) return;
  const username = String(req.params.username || '');
  try {
    const user = await cognito.send(new AdminGetUserCommand({ UserPoolId: userPoolId, Username: username }));
    if (user.UserStatus !== 'FORCE_CHANGE_PASSWORD') {
      return res.status(409).json({ error: 'This account has already completed its first sign-in.' });
    }
    const email = user.UserAttributes?.find((attribute) => attribute.Name === 'email')?.Value;
    if (!email) return res.status(400).json({ error: 'This account has no email address for its invitation.' });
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

app.patch('/api/admin/staff/:username', requireStaff, requireBoss, async (req, res) => {
  const userPoolId = getStaffPoolId(res);
  if (!userPoolId) return;
  const username = String(req.params.username || '');
  const name = req.body.name == null ? undefined : String(req.body.name).trim();
  const role = req.body.role == null ? undefined : String(req.body.role).trim().toLowerCase();
  const enabled = req.body.enabled;
  if (!username || username.length > 128) return res.status(400).json({ error: 'Invalid staff account.' });
  if (name !== undefined && (!name || name.length > 100)) return res.status(400).json({ error: 'Enter a name up to 100 characters.' });
  if (role !== undefined && !staffRoles.includes(role)) return res.status(400).json({ error: 'Choose viewer, editor, or admin. The boss role is assigned in Cognito.' });
  if (enabled !== undefined && typeof enabled !== 'boolean') return res.status(400).json({ error: 'Account status must be enabled or disabled.' });
  const isSelf = username === req.session.staff.username || username === req.session.staff.email || username === req.session.staff.sub;
  if (isSelf && enabled === false) return res.status(400).json({ error: 'The boss account cannot disable itself.' });
  try {
    const currentGroups = await getUserGroups(userPoolId, username);
    if (role !== undefined && currentGroups.includes('boss')) {
      return res.status(400).json({ error: 'The boss role is assigned in Cognito and cannot be changed here.' });
    }
    if (name !== undefined) {
      await cognito.send(new AdminUpdateUserAttributesCommand({
        UserPoolId: userPoolId,
        Username: username,
        UserAttributes: [{ Name: 'name', Value: name }],
      }));
    }
    if (role !== undefined) {
      for (const groupName of staffRoles) {
        if (currentGroups.includes(groupName) && groupName !== role) {
          await cognito.send(new AdminRemoveUserFromGroupCommand({ UserPoolId: userPoolId, Username: username, GroupName: groupName }));
        }
      }
      if (!currentGroups.includes(role)) {
        await cognito.send(new AdminAddUserToGroupCommand({ UserPoolId: userPoolId, Username: username, GroupName: role }));
      }
    }
    if (enabled === true) await cognito.send(new AdminEnableUserCommand({ UserPoolId: userPoolId, Username: username }));
    if (enabled === false) await cognito.send(new AdminDisableUserCommand({ UserPoolId: userPoolId, Username: username }));
    res.json({ message: 'Staff account updated.' });
  } catch (error) {
    console.error('Cognito staff update failed:', error.name);
    res.status(500).json({ error: 'Unable to update the Cognito staff account.' });
  }
});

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
  { path: '/admin/staff', view: 'admin/staff', title: 'Staff Accounts', mode: 'admin', page: 'staff', bossOnly: true },
];

pageRoutes.forEach(({ path: routePath, view, title, mode, page, bossOnly }) => {
  app.get(routePath, ...(mode === 'admin' ? [requireStaff, ...(bossOnly ? [requireBoss] : [])] : []), (req, res) => {
    res.render(view, {
      title: `${title} | SRCA`,
      initialMode: mode,
      initialPage: page,
      staffUser: req.session.staff || null,
    });
  });
});

app.listen(port, () => {
  console.log(`SRCA app listening on http://localhost:${port}`);
});

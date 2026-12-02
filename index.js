const express = require('express');
const session = require('express-session');
const path = require('path');
const crypto = require('crypto');
const {
  AdminInitiateAuthCommand,
  AdminRespondToAuthChallengeCommand,
  CognitoIdentityProviderClient,
} = require('@aws-sdk/client-cognito-identity-provider');
const db = require('./db');

const app = express();
const port = process.env.PORT || 3000;

app.locals.db = db;
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
const isProduction = process.env.NODE_ENV === 'production';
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

const cognitoRegion = process.env.COGNITO_REGION || process.env.AWS_REGION;
const cognitoClientId = process.env.COGNITO_CLIENT_ID;
const cognitoClientSecret = process.env.COGNITO_CLIENT_SECRET;
const cognito = cognitoRegion ? new CognitoIdentityProviderClient({ region: cognitoRegion }) : null;

function cognitoSecretHash(username) {
  if (!cognitoClientSecret) return undefined;
  return crypto.createHmac('sha256', cognitoClientSecret).update(`${username}${cognitoClientId}`).digest('base64');
}

function requireStaff(req, res, next) {
  if (req.session.staff) return next();
  if (req.path.startsWith('/api/')) return res.status(401).json({ error: 'Please sign in to continue.' });
  res.redirect(`/login?next=${encodeURIComponent(req.originalUrl)}`);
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
  req.session.regenerate((error) => {
    if (error) return res.status(500).json({ error: 'Unable to start a secure session.' });
    req.session.staff = {
      sub: claims.sub,
      email: claims.email || claims['cognito:username'],
      name: claims.name || claims.email || claims['cognito:username'],
      role: claims['cognito:groups']?.[0] || 'Staff',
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
  app.get(routePath, ...(mode === 'admin' ? [requireStaff] : []), (req, res) => {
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

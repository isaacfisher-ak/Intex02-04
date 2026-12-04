// Load environment variables before reading database configuration.
require('dotenv').config();

// Node's file-system and path helpers support the local SSL certificate.
const fs = require('fs');
const path = require('path');
// Knex provides the shared PostgreSQL query builder used throughout the app.
const knex = require('knex');

// These values are required together; warn rather than crash in a deliberately
// database-free local setup only when every required variable is absent.
const requiredVariables = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);

if (missingVariables.length === requiredVariables.length) {
  console.warn('PostgreSQL is not configured; the app is running without a database connection.');
  module.exports = null;
} else if (missingVariables.length > 0) {
  // A partial configuration is ambiguous and may hide a production outage.
  throw new Error(`Missing database environment variables: ${missingVariables.join(', ')}`);
} else {
  // Convert and validate the optional port before passing it to pg.
  const port = Number(process.env.DB_PORT || 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid port number between 1 and 65535.');
  }

  // SSL is enabled explicitly so production can verify AWS RDS certificates.
  // The pool stays small and starts idle, reducing unnecessary local resources.
  module.exports = knex({
    client: 'pg',
    connection: {
      host: process.env.DB_HOST,
      port,
      database: process.env.DB_NAME,
      user: process.env.DB_USER,
      password: process.env.DB_PASSWORD,
      ssl: process.env.DB_SSL === 'true'
        ? {
            ca: fs.readFileSync(path.join(__dirname, 'certs', 'rds-global-bundle.pem'), 'utf8'),
            rejectUnauthorized: true,
          }
        : false,
    },
    pool: {
      min: 0,
      max: 10,
    },
  });
}

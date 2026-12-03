require('dotenv').config();

const fs = require('fs');
const path = require('path');
const knex = require('knex');

const requiredVariables = ['DB_HOST', 'DB_NAME', 'DB_USER', 'DB_PASSWORD'];
const missingVariables = requiredVariables.filter((name) => !process.env[name]);

if (missingVariables.length === requiredVariables.length) {
  console.warn('PostgreSQL is not configured; the app is running without a database connection.');
  module.exports = null;
} else if (missingVariables.length > 0) {
  throw new Error(`Missing database environment variables: ${missingVariables.join(', ')}`);
} else {
  const port = Number(process.env.DB_PORT || 5432);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('DB_PORT must be a valid port number between 1 and 65535.');
  }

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

# Intex02-04

## Run the app

The Express app has one EJS view for each public page, the login page, and each
admin page. These views share `views/partials/app-shell.ejs`. The existing
interactive page rendering and demo state remain in `public/js/app.js`, and
styles are in `public/css/styles.css`. The original `index.html` remains
unchanged as a reference template.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and add your PostgreSQL connection values.
3. Start the server with `npm start`.
4. Open `http://localhost:3000`.

The server uses the `PORT` environment variable when provided; otherwise it
listens on port 3000.

The shared Knex connection is available as `req.app.locals.db` in Express
routes. Set `DB_SSL=true` when your PostgreSQL provider requires SSL.

Public pages have their own routes (for example, `/businesses` and
`/impact-map`). Admin routes are under `/admin`; visiting one while signed out
shows the login page.

ERD
View Database Schema [here](docs/erd.md)
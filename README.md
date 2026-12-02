# Intex02-04

## Run the app

The Express app has one EJS view for each public page, the login page, and each
admin page. These views share `views/partials/app-shell.ejs`. The existing
interactive page rendering and demo state remain in `public/js/app.js`, and
styles are in `public/css/styles.css`. The original `index.html` remains
unchanged as a reference template.

1. Install dependencies with `npm install`.
2. Create .env and add your PostgreSQL connection values.
3. Start the server with `npm start`.
4. Open `http://localhost:3000`.

The server uses the `PORT` environment variable when provided; otherwise it
listens on port 3000.

The shared Knex connection is available as `req.app.locals.db` in Express
routes. Set `DB_SSL=true` when your PostgreSQL provider requires SSL.
The home-page staff headline counts rows in `staff` where `staff_role` is
`Field Officer`; its location and established-year text are static.

Public pages have their own routes (for example, `/businesses` and
`/impact-map`). Admin routes are under `/admin`; visiting one while signed out
shows the login page.

The impact map uses Leaflet and plots published database projects using the GPS
coordinates from each project's latest entry. Standard OpenStreetMap is the
default base layer; the map control can switch to OpenTopoMap. Both layers need
an internet connection and display their required attribution. They do not
require API keys; follow each tile service's usage policy, and choose a hosted
tile provider if the site needs higher or production-scale traffic.

Editable public-page content, saved drafts, and version history are stored in
`data/site-content.json`. EJS remains the page template; it receives the
persisted content when rendering the app shell. The server needs write access
to this file, and the hosting environment must preserve it across restarts.
This file-based store is intended for a single-server prototype.

Editors can save drafts but cannot publish; Admins can edit and approve/publish
drafts; Viewers are read-only. This is still demo authorization: the submitted
role is not verified against a server-side login session. Other demo data, such
as CRM and field-review changes, is not persisted.

Projects on the public Home, Our Work, Impact Map, and Businesses pages come
from `Projects`, `Pillars`, and the latest `Project_Entries` row. The Businesses
page shows published projects with `Pillar_ID` 3 (Job Creation). Projects do not
appear publicly until site management includes them in a draft and an Admin
publishes that selection. In Site Management → Our Work, an Editor or Admin
can select projects in a draft; the published project IDs are stored in
`data/site-content.json`, so the ERD does not need a publishing column. Public
pages receive only published project summaries; notes, staff IDs, and consent
records are not sent to the browser. Eligible public photos are referenced
through validated local URLs. The Businesses page uses Job Creation projects
because the ERD has no separate business-profile table; university opportunities
show an empty state because the ERD has no matching table. Accountability data is read
from the funding, project-funding, and accountability-document tables.

Project cards sum the non-null people-served, employee, hours, and revenue
values across all of a project's entries. The latest entry still supplies its
date, type, and map location. Approved project photos are joined through
entries and displayed one at a time with previous/next controls; a visitor can
browse all eligible photos for a project. Photos are shown only when
`All_Consent_Recorded` is true and `Project_Review_Status.Review_Status` is
`Approved`. `Photo_Name`
is reduced to a basename and resolved only within `public/sample-photos`;
unsupported formats, missing files, and unsafe paths are omitted. The source folder is
blocked from normal static serving; image requests recheck that the associated
project remains published and the photo remains approved and consent-cleared.
Project descriptions are maintained on the project record by Admins and shown
as brief supporting text on public project views. In Admin Portal → Field Review,
Admins can edit project descriptions and entry records,
mark projects available for publishing, review photos, and update individual
consent records and each photo's consent summary. Changing consent resets an
approved photo to Pending; approval requires verified consent and a valid local
image. Project availability is persisted in `data/site-content.json` (not the
ERD), while the Published Projects page remains the separate final decision on
which available projects are public. Previously published projects default to
available when this setting is first used.

The project and photo review endpoints use the app's demo role header; as with
the other prototype admin tools, this is not server-side authentication and is
not safe to expose publicly.

ERD
View Database Schema [here](docs/erd.md)
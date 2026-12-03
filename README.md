# Intex02-04

## Run the app

The Express app has one EJS view for each public page, the login page, and each
admin page. These views share `views/partials/app-shell.ejs`. The existing
interactive page rendering and demo state remain in `public/js/app.js`, and
styles are in `public/css/styles.css`. The original `index.html` remains
unchanged as a reference template.

1. Install dependencies with `npm install`.
2. Copy `.env.example` to `.env` and set the PostgreSQL, Cognito, and session
   values. The Cognito app client must allow `USER_PASSWORD_AUTH`; keep its
   optional client secret server-side in `COGNITO_CLIENT_SECRET`. Normal staff
   sign-in and MFA use Cognito user-pool authentication APIs and do not require
   AWS IAM credentials.

   AWS credentials are needed for Boss staff-management features. For local
   development, install AWS CLI v2 if needed, configure the profile named by
   `AWS_PROFILE` with
   `aws configure sso --profile <profile-name>`, then run
   `aws sso login --profile <profile-name>` before starting the app. You can
   verify credentials with
   `aws sts get-caller-identity --profile <profile-name>`. Merely setting
   `AWS_PROFILE` does not create a profile or credentials.

   The public Contact form sends messages through Amazon SES v2. Set
   `CONTACT_FORM_REGION` and `CONTACT_FORM_FROM_EMAIL` to a verified SES sender
   identity. Local AWS credentials or the deployment instance role must allow
   `ses:SendEmail`; while SES is in its sandbox, the recipient must also be
   verified. The visitor's address is used as Reply-To, not From.

   Bedrock uses an Amazon Bedrock API key, not the AWS profile. Create a key in
   the Bedrock console's **API keys** section and set it as
   `AWS_BEARER_TOKEN_BEDROCK` in your local `.env` or hosting environment. Keep
   the key secret and never commit it. Short-term keys expire with the session
   (up to 12 hours); long-term keys are for exploration and should be rotated
   before expiration.

   On Elastic Beanstalk, do not set `AWS_PROFILE` or deploy the local `.env`.
   Set the app's Cognito, database, and session variables in the environment's
   software properties. If the Boss staff-management features are needed,
   attach an IAM role as the environment's **EC2 instance profile** (not just
   its EB service role). That role needs `ListUsers`, `AdminGetUser`,
   `AdminCreateUser`, `AdminDeleteUser`, `AdminUpdateUserAttributes`,
   `AdminDisableUser`, and `AdminEnableUser`.
   The Bedrock API key's IAM principal must be allowed to use the selected
   model and `bedrock:CallWithBearerToken`.

   Field photos are stored in a private Amazon S3 bucket. Set
   `PHOTO_S3_BUCKET` and `PHOTO_S3_REGION` in local `.env`; the region falls
   back to `AWS_REGION`, `AWS_DEFAULT_REGION`, or `COGNITO_REGION`. Local
   development uses the AWS SDK credential chain (the configured `AWS_PROFILE`
   works with AWS CLI v2 SSO). On Elastic Beanstalk, set the same bucket and
   region as environment properties and grant the EC2 instance profile
   `s3:PutObject`, `s3:GetObject`, and `s3:DeleteObject` on that bucket's
   `sample-photos/*` prefix. Keep the bucket private and leave S3 Block Public
   Access enabled; photo reads go through the app's project-publication and
   admin-authenticated routes.

   To copy the existing `public/sample-photos` files to S3, first review the
   planned keys with `node scripts/migrate_sample_photos_to_s3.js --dry-run`,
   then upload with `node scripts/migrate_sample_photos_to_s3.js`. The script
   can be rerun safely; it uploads files using their original basenames and a
   lowercase extension under `sample-photos/`. The database continues to store
   the existing `/sample-photos/<filename>` paths in `photo_name`.
3. Start the server with `npm start`.
4. Open `http://localhost:3000`.

The server uses the `PORT` environment variable when provided; otherwise it
listens on port 3000.

The shared Knex connection is available as `req.app.locals.db` in Express
routes. Set `DB_SSL=true` when your PostgreSQL provider requires SSL.
For a new database, create the tables with `scripts/create_schema.sql`. To use
the public inquiry forms without sample records, also run
`scripts/migrate_get_involved_inquiries.sql` to add their lookup choices. To
load sample records instead, run `scripts/seed_sample_data.sql` first; it
includes those choices. Apply the migration to an existing database before
accepting public inquiries. The Get Involved form saves submitter and inquiry
details in the CRM tables. The Contact form sends its submissions through SES
without saving them to the database. Its recipient is managed in the Contact &
Footer admin editor and takes effect when the draft is published.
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

Staff passwords and MFA are authenticated by Cognito. After verifying Cognito's
ID token, the app looks up the matching email in PostgreSQL's `staff` table and
uses `staff_role` to create the eight-hour application session. The supported
roles are `Admin`, `Editor`, `Boss`, `Viewer`, and `Field Officer`. New staff
members with site access are created in both Cognito and the staff table;
Field Officers are added to the staff table only and cannot sign in to the
website. Admins can manage non-admin staff, but only the Boss can assign the
Admin role or manage existing Admin and Boss accounts. Cognito groups are not
used to assign access to newly created users.

Field Officers are tracked for operational purposes, including the home-page
Field Officer count, but have no website session or admin-page access. On the
first successful sign-in, existing Cognito accounts without a staff record are
linked using their current Cognito role group. Once a staff-table record exists,
its `staff_role` is authoritative. Role or account changes take effect after
the current session ends. Editors can save drafts but cannot publish; Admins
and Bosses can edit and publish content and manage project records; Viewers are
read-only. Admins and the Boss can manage staff accounts within their assigned
permissions. Email, SMS, and authenticator-app MFA challenges are supported. The admin CRM loads
inquiries and related submitter, organization, pillar, support, and contact data
from PostgreSQL. CRM status, owner, notes, additional contacts, and triage
overrides are saved there as well. The AI reply feature drafts text but does
not send email; marking an inquiry contacted only updates its status and
response timestamp. Amazon Bedrock triage and reply drafting are disabled until
`BEDROCK_ENABLED=true`, `BEDROCK_REGION`, `BEDROCK_MODEL_ID`, and
`AWS_BEARER_TOKEN_BEDROCK` are configured. Enable model access in that AWS
region and set a model ID that supports the Bedrock Converse API. Triage sends
inquiry details and eligible staff names to Bedrock; reply drafting sends
inquiry details and submitter first name. Neither flow sends submitter email
or phone. Review privacy disclosures and set AWS Budgets before enabling
public inquiry triage.

Projects on the public Home, Our Work, Impact Map, and Businesses pages come
from `Projects`, `Pillars`, and the latest `Project_Entries` row. The Businesses
page shows published projects with `Pillar_ID` 3 (Job Creation). Projects do not
appear publicly until site management includes them in a draft and an Admin
publishes that selection. In Site Management → Our Work, an Editor or Admin
can select projects in a draft; the published project IDs are stored in
`data/site-content.json`, so the ERD does not need a publishing column. Public
pages receive only published project summaries; notes, staff IDs, and consent
records are not sent to the browser. Eligible public photos are referenced
through validated app URLs that stream approved S3 objects. The Businesses page uses Job Creation projects
because the ERD has no separate business-profile table. Accountability shows
the total awards from `Funding`, project allocation totals grouped by pillar
from `Project_Funding`, and public links from `Accountability_Documents`.
Funding values are displayed as USD.

Project cards sum the non-null people-served, employee, hours, and revenue
values across all of a project's entries. The latest entry still supplies its
date, type, and map location. Approved project photos are joined through
entries and displayed one at a time with previous/next controls; a visitor can
browse all eligible photos for a project. Photos are shown only when
`All_Consent_Recorded` is true and `Project_Review_Status.Review_Status` is
`Approved`. `Photo_Name` is validated as `/sample-photos/<filename>` and mapped
to the private S3 key `sample-photos/<filename>` with the extension normalized
to lowercase; unsafe paths and unsupported formats are omitted. The local source folder is blocked from normal static
serving; public image requests recheck that the associated project remains
published and the photo remains approved and consent-cleared. Admin previews
use a separate staff-authenticated route.
Homepage pillar cards select their images from these eligible database photo
records by `Photo_Name` basename: `Education - 1.JPG`, `WASH Station.JPG`, and
`Home Repair - After.JPG`. The associated project must also be available and
published. The images are never served directly from the `sample-photos` folder.
Project descriptions are maintained on the project record by Admins and shown
as brief supporting text on public project views. In Admin Portal → Field Review,
Admins and Bosses can edit project descriptions and entry records,
mark projects available for publishing, review photos, and update individual
consent records and each photo's consent summary. Changing consent resets an
approved photo to Pending; approval requires verified consent and a valid local
image. Project availability is persisted in `data/site-content.json` (not the
ERD), while the Published Projects page remains the separate final decision on
which available projects are public. Previously published projects default to
available when this setting is first used.

Project and photo-review endpoints require an authenticated Admin or Boss
session. Staff-management endpoints and the Staff Accounts page require the
Admin or Boss role.

ERD
View Database Schema [here](docs/erd.md)

-- Small, repeatable PostgreSQL seed using lowercase PostgreSQL identifiers.
-- Run with psql against an empty/test database, for example:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/create_schema.sql
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -f scripts/seed_sample_data.sql
-- The SQL stores image paths in project_photos.photo_name. The corresponding
-- files are served from public/sample-photos/ by Express static middleware.
-- Consent rows below are fixture data only; they do not assert that consent
-- for the supplied photographs has been verified.
-- Sample staff passwords are deliberately unusable; do not use these rows
-- for authentication without replacing them with properly hashed passwords.

BEGIN;

INSERT INTO "pillars" ("pillar_id", "pillar_name") VALUES
  (1, 'Education'),
  (2, 'Water, Sanitation & Hygiene'),
  (3, 'Community Development'),
  (4, 'Basic Human Needs'),
  (5, 'Job Creation')
ON CONFLICT DO NOTHING;

INSERT INTO "staff" ("staff_id", "staff_email", "staff_first", "staff_last", "staff_password_hash", "staff_role") VALUES
  (1, 'malia.staff@example.test', 'Malia', 'Ramo', 'SAMPLE_ACCOUNT_DISABLED', 'Admin'),
  (2, 'jonah.field@example.test', 'Jonah', 'Tasi', 'SAMPLE_ACCOUNT_DISABLED', 'Field Officer'),
  (3, 'lina.review@example.test', 'Lina', 'Kele', 'SAMPLE_ACCOUNT_DISABLED', 'Reviewer')
ON CONFLICT DO NOTHING;

INSERT INTO "support_types" ("support_type_id", "support_type_name") VALUES
  (1, 'Funding'),
  (2, 'Volunteer'),
  (3, 'University partnership'),
  (4, 'Business partnership'),
  (5, 'General inquiry'),
  (6, 'Student Projects'),
  (7, 'Mentoring'),
  (8, 'Expertise'),
  (9, 'In-Kind')
ON CONFLICT DO NOTHING;

INSERT INTO "submitters" ("submitter_id", "submitter_email", "submitter_phone", "title", "submitter_first_name", "submitter_last_name") VALUES
  (1, 'ana.donor@example.test', '+677 700 0101', 'Ms.', 'Ana', 'Kora'),
  (2, 'peter.university@example.test', '+677 700 0102', 'Dr.', 'Peter', 'Mane'),
  (3, 'ruth.community@example.test', '+677 700 0103', 'Ms.', 'Ruth', 'Sina'),
  (4, 'david.business@example.test', '+677 700 0104', 'Mr.', 'David', 'Talo'),
  (5, 'grace.volunteer@example.test', '+677 700 0105', 'Ms.', 'Grace', 'Lilo'),
  (6, 'leo.general@example.test', '+677 700 0106', 'Mr.', 'Leo', 'Ari')
ON CONFLICT DO NOTHING;

INSERT INTO "submitter_organization" ("submitter_id", "organization", "role", "university", "program") VALUES
  (1, 'Kora Family Fund', 'Program Officer', NULL, NULL),
  (2, 'Pacific Learning Institute', 'Faculty Lead', 'Pacific Learning Institute', 'Community Education'),
  (3, 'West Honiara Community Group', 'Coordinator', NULL, NULL),
  (4, 'Island Supply Co.', 'Community Partnerships Manager', NULL, NULL)
ON CONFLICT DO NOTHING;

INSERT INTO "inquiry_info" (
  "inquiry_id", "submitter_id", "inquiry_submitted_timestamp", "source_page", "inquiry_type", "state", "country",
  "giving_range", "inquiry_message", "newsletter_opt_in", "consent_to_be_contacted", "crm_record_status",
  "staff_id", "crm_staff_notes", "last_staff_response_timestamp", "ai_triage_value", "ai_spam_flag",
  "ai_suggested_owner", "ai_override_type", "ai_staff_override_log"
) VALUES
  (1, 1, '2026-10-03 09:20:00', '/get-involved', 'Donor', 'Guadalcanal', 'Solomon Islands', '$1,000-$5,000', 'Interested in supporting school learning materials.', TRUE, TRUE, 'New', 1, NULL, NULL, 'High', 'No', 'Malia Ramo', NULL, NULL),
  (2, 2, '2026-10-07 14:05:00', '/get-involved', 'University', 'Western Province', 'Solomon Islands', NULL, 'Would like to explore a student field placement and education partnership.', TRUE, TRUE, 'In Progress', 1, 'Schedule an introductory call and share the project brief.', '2026-10-09 10:30:00', 'High', 'No', 'Malia Ramo', NULL, NULL),
  (3, 3, '2026-10-12 08:45:00', '/contact', 'Other', 'Guadalcanal', 'Solomon Islands', NULL, 'Our community is interested in clean water access and a WASH station.', FALSE, TRUE, 'Contacted', 2, 'Field team requested location details.', '2026-10-15 13:10:00', 'High', 'No', 'Jonah Tasi', NULL, NULL),
  (4, 4, '2026-10-16 11:25:00', '/businesses', 'Business', 'Guadalcanal', 'Solomon Islands', '$500-$1,000', 'We may be able to donate supplies for a home repair project.', TRUE, TRUE, 'New', 1, NULL, NULL, 'Medium', 'No', 'Malia Ramo', NULL, NULL),
  (5, 5, '2026-10-21 16:40:00', '/get-involved', 'Volunteer/Mentor', 'Central Province', 'Solomon Islands', NULL, 'I would like to volunteer at a future community event.', TRUE, TRUE, 'Qualified', 2, 'Keep on volunteer follow-up list.', '2026-10-23 09:00:00', 'Medium', 'No', 'Jonah Tasi', NULL, NULL),
  (6, 6, '2026-10-26 07:55:00', '/contact', 'Other', 'Honiara', 'Solomon Islands', NULL, 'Please send more information about the association’s current programs.', FALSE, TRUE, 'Closed', 1, 'Sent public program overview.', '2026-10-27 12:15:00', 'Low', 'No', 'Malia Ramo', NULL, NULL)
ON CONFLICT DO NOTHING;

INSERT INTO "funding" ("funding_id", "inquiry_id", "amount_awarded", "award_date") VALUES
  (1, 1, 5000.00, '2026-10-10'),
  (2, 4, 2500.00, '2026-10-20')
ON CONFLICT DO NOTHING;

INSERT INTO "additional_contacts" ("inquiry_id", "additional_contact_email", "additional_contact_first", "additional_contact_last", "additional_contact_relation") VALUES
  (2, 'talia.student@example.test', 'Talia', 'Rove', 'Student coordinator'),
  (4, 'mike.operations@example.test', 'Mike', 'Sato', 'Operations contact')
ON CONFLICT DO NOTHING;

INSERT INTO "inquiry_pillar" ("inquiry_id", "pillar_id") VALUES
  (1, 1), (2, 1), (2, 3), (3, 2), (4, 3), (5, 3), (6, 1), (6, 2)
ON CONFLICT DO NOTHING;

INSERT INTO "inquiry_support" ("inquiry_id", "support_type_id") VALUES
  (1, 1), (2, 3), (3, 1), (4, 4), (5, 2), (6, 5)
ON CONFLICT DO NOTHING;

INSERT INTO "projects" ("project_id", "project_name", "pillar_id") VALUES
  (1, 'Community Learning Support', 1),
  (2, 'Community WASH Improvements', 2),
  (3, 'Safe and Resilient Homes', 3)
ON CONFLICT DO NOTHING;

INSERT INTO "project_funding" ("project_funding_id", "project_id", "funding_id", "amount_allocated", "date") VALUES
  (1, 1, 1, 3000, '2026-10-11 09:00:00'),
  (2, 2, 1, 2000, '2026-10-12 09:00:00'),
  (3, 3, 2, 2500, '2026-10-21 09:00:00')
ON CONFLICT DO NOTHING;

INSERT INTO "project_entries" ("entry_id", "project_id", "entry_timestamp", "entry_type", "location_gps", "people_served", "employees", "hours", "monthly_revenue", "note", "staff_id") VALUES
  (1, 1, '2026-09-14 09:00:00', 'Milestone', '-9.4456, 159.9729', 32, 2, 18.5, NULL, 'Delivered learning materials and held a small group learning session.', 2),
  (2, 1, '2026-10-02 10:15:00', 'Update', '-9.4456, 159.9729', 28, 2, 12.0, NULL, 'Follow-up visit with learners and community volunteers.', 2),
  (3, 2, '2026-09-20 08:30:00', 'Milestone', '-9.4302, 159.9551', 45, 3, 26.0, NULL, 'Completed a community WASH station improvement.', 2),
  (4, 2, '2026-10-11 13:40:00', 'Update', '-9.4302, 159.9551', 45, 2, 9.5, NULL, 'Water tank installed; team completed basic maintenance orientation.', 2),
  (5, 3, '2026-09-26 11:10:00', 'Before', '-9.4387, 159.9660', 1, 3, 16.0, NULL, 'Documented home repair needs before work began.', 2),
  (6, 3, '2026-10-05 15:20:00', 'After', '-9.4387, 159.9660', 1, 3, 31.0, NULL, 'Home repair completed; follow-up review requested.', 2),
  (7, 3, '2026-10-19 09:30:00', 'Update', '-9.4387, 159.9660', 1, 2, 8.0, NULL, 'Completed sink installation and checked water access.', 2)
ON CONFLICT DO NOTHING;

INSERT INTO "project_photos" ("photo_id", "entry_id", "photo_name", "all_consent_recorded") VALUES
  (1, 1, '/sample-photos/Education - 1.JPG', FALSE),
  (2, 3, '/sample-photos/WASH Station.JPG', FALSE),
  (3, 4, '/sample-photos/Water Tank - 1.JPG', FALSE),
  (4, 5, '/sample-photos/Home Repair - Before.JPG', FALSE),
  (5, 6, '/sample-photos/Home Repair - After.JPG', FALSE),
  (6, 7, '/sample-photos/Completed Sink.JPG', FALSE)
ON CONFLICT DO NOTHING;

INSERT INTO "photo_people" ("person_id", "person_first_name", "person_last_name") VALUES
  (1, 'Sample', 'Community Member'),
  (2, 'Sample', 'Volunteer')
ON CONFLICT DO NOTHING;

INSERT INTO "photo_consent" ("consent_id", "photo_id", "person_id", "consent_given_by", "consent_date", "guardian_name") VALUES
  (1, 1, 2, 'TEST FIXTURE - verify before use', NULL, NULL),
  (2, 2, 1, 'TEST FIXTURE - verify before use', NULL, NULL),
  (3, 4, 1, 'TEST FIXTURE - verify before use', NULL, NULL),
  (4, 5, 1, 'TEST FIXTURE - verify before use', NULL, NULL),
  (5, 6, 1, 'TEST FIXTURE - verify before use', NULL, NULL)
ON CONFLICT DO NOTHING;

INSERT INTO "project_review_status" ("photo_id", "review_status") VALUES
  (1, 'Pending'),
  (2, 'Pending'),
  (3, 'Pending'),
  (4, 'Pending'),
  (5, 'Pending'),
  (6, 'Pending')
ON CONFLICT DO NOTHING;

SELECT setval(pg_get_serial_sequence('pillars', 'pillar_id'), COALESCE(MAX("pillar_id"), 1), COUNT(*) > 0) FROM "pillars";
SELECT setval(pg_get_serial_sequence('staff', 'staff_id'), COALESCE(MAX("staff_id"), 1), COUNT(*) > 0) FROM "staff";
SELECT setval(pg_get_serial_sequence('support_types', 'support_type_id'), COALESCE(MAX("support_type_id"), 1), COUNT(*) > 0) FROM "support_types";
SELECT setval(pg_get_serial_sequence('submitters', 'submitter_id'), COALESCE(MAX("submitter_id"), 1), COUNT(*) > 0) FROM "submitters";
SELECT setval(pg_get_serial_sequence('inquiry_info', 'inquiry_id'), COALESCE(MAX("inquiry_id"), 1), COUNT(*) > 0) FROM "inquiry_info";
SELECT setval(pg_get_serial_sequence('funding', 'funding_id'), COALESCE(MAX("funding_id"), 1), COUNT(*) > 0) FROM "funding";
SELECT setval(pg_get_serial_sequence('projects', 'project_id'), COALESCE(MAX("project_id"), 1), COUNT(*) > 0) FROM "projects";
SELECT setval(pg_get_serial_sequence('project_funding', 'project_funding_id'), COALESCE(MAX("project_funding_id"), 1), COUNT(*) > 0) FROM "project_funding";
SELECT setval(pg_get_serial_sequence('project_entries', 'entry_id'), COALESCE(MAX("entry_id"), 1), COUNT(*) > 0) FROM "project_entries";
SELECT setval(pg_get_serial_sequence('project_photos', 'photo_id'), COALESCE(MAX("photo_id"), 1), COUNT(*) > 0) FROM "project_photos";
SELECT setval(pg_get_serial_sequence('photo_people', 'person_id'), COALESCE(MAX("person_id"), 1), COUNT(*) > 0) FROM "photo_people";
SELECT setval(pg_get_serial_sequence('photo_consent', 'consent_id'), COALESCE(MAX("consent_id"), 1), COUNT(*) > 0) FROM "photo_consent";

COMMIT;

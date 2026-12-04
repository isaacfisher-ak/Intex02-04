-- Migration: add an inquiry-type column for CRM categorization and normalize
-- lookup tables by inserting missing pillar/support values idempotently.
BEGIN;

ALTER TABLE "inquiry_info"
  ADD COLUMN IF NOT EXISTS "inquiry_type" text;

INSERT INTO "pillars" ("pillar_name") VALUES
  ('Education'),
  ('Basic Human Needs'),
  ('Job Creation')
ON CONFLICT ("pillar_name") DO NOTHING;

INSERT INTO "support_types" ("support_type_name") VALUES
  ('Funding'),
  ('Student Projects'),
  ('Mentoring'),
  ('Expertise'),
  ('In-Kind')
ON CONFLICT ("support_type_name") DO NOTHING;

COMMIT;

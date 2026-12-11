-- MVP virada: persistência do web no Postgres.
-- app_state guarda o snapshot durável do store + sessões (ver ADR 0008);
-- leads ganha audience/message do formulário de contato da landing.
CREATE TABLE IF NOT EXISTS "app_state" (
  "key" varchar(64) PRIMARY KEY,
  "payload" jsonb NOT NULL,
  "updated_at" timestamptz NOT NULL DEFAULT now()
);
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "audience" varchar(16);
ALTER TABLE "leads" ADD COLUMN IF NOT EXISTS "message" text;

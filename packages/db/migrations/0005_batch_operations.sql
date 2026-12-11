-- Operação B2B de 30 dias (M2/M3/M4): ingestão de frotas, vistoria com
-- sanitização NIST 800-88, book público de lotes e ledger de transações
-- que alimenta o Índice Desengaveta. 100% aditiva: nenhuma coluna ou
-- tabela existente é alterada/renomeada (ver ADR 0012).
ALTER TABLE "lots" ADD COLUMN IF NOT EXISTS "slug" text;
ALTER TABLE "lots" ADD COLUMN IF NOT EXISTS "batch_hash" varchar(128);
CREATE UNIQUE INDEX IF NOT EXISTS "lots_slug_unique" ON "lots" ("slug") WHERE "slug" IS NOT NULL;
CREATE UNIQUE INDEX IF NOT EXISTS "lots_batch_hash_unique" ON "lots" ("batch_hash") WHERE "batch_hash" IS NOT NULL;

ALTER TABLE "devices" ADD COLUMN IF NOT EXISTS "imei_valid" boolean;
ALTER TABLE "devices" ADD COLUMN IF NOT EXISTS "observation" text;

ALTER TABLE "inspections" ADD COLUMN IF NOT EXISTS "battery_health_pct" integer;
ALTER TABLE "inspections" ADD COLUMN IF NOT EXISTS "original_parts" boolean;
ALTER TABLE "inspections" ADD COLUMN IF NOT EXISTS "wipe_method" varchar(32);
ALTER TABLE "inspections" ADD COLUMN IF NOT EXISTS "wiped_at" timestamptz;

CREATE TABLE IF NOT EXISTS "batch_certificates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "lot_id" uuid NOT NULL REFERENCES "lots" ("id") ON DELETE CASCADE,
  "responsible_org_id" uuid REFERENCES "organizations" ("id"),
  "code" varchar(64) NOT NULL,
  "hash" varchar(128) NOT NULL,
  "batch_hash" varchar(128) NOT NULL,
  "standard" varchar(32) NOT NULL DEFAULT 'NIST 800-88',
  "imeis_snapshot" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "batch_certificates_code_unique" ON "batch_certificates" ("code");
CREATE UNIQUE INDEX IF NOT EXISTS "batch_certificates_batch_hash_unique" ON "batch_certificates" ("batch_hash");
CREATE INDEX IF NOT EXISTS "batch_certificates_lot_idx" ON "batch_certificates" ("lot_id");

CREATE TABLE IF NOT EXISTS "batch_imports" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "lot_id" uuid NOT NULL REFERENCES "lots" ("id") ON DELETE CASCADE,
  "org_id" uuid NOT NULL REFERENCES "organizations" ("id") ON DELETE CASCADE,
  "file_name" text NOT NULL,
  "format" varchar(8) NOT NULL,
  "rows_total" integer NOT NULL DEFAULT 0,
  "rows_valid" integer NOT NULL DEFAULT 0,
  "rows_invalid" integer NOT NULL DEFAULT 0,
  "errors" jsonb NOT NULL DEFAULT '[]'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "batch_imports_lot_idx" ON "batch_imports" ("lot_id");

CREATE TABLE IF NOT EXISTS "transaction_history" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "settlement_id" uuid,
  "lot_id" uuid NOT NULL REFERENCES "lots" ("id") ON DELETE CASCADE,
  "device_id" uuid REFERENCES "devices" ("id") ON DELETE SET NULL,
  "model_key" text NOT NULL,
  "grade" varchar(2) NOT NULL,
  "unit_price_cents" integer NOT NULL,
  "sold_at" timestamptz NOT NULL DEFAULT now(),
  "source" varchar(32) NOT NULL DEFAULT 'settlement',
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "transaction_history_model_grade_idx" ON "transaction_history" ("model_key", "grade");
CREATE INDEX IF NOT EXISTS "transaction_history_lot_idx" ON "transaction_history" ("lot_id");

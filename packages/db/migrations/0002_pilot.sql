-- 0002_pilot.sql — Fase 3 (Marco A): rodadas do piloto, versões de tabela
-- de preços, entradas de preço e feature flags; lotes ganham rodada e
-- versões congeladas. Espelha packages/db/src/schema.ts.
-- ATENÇÃO: statement-breakpoint é o separador que o migrator do Drizzle usa.

CREATE TYPE price_table_status AS ENUM ('DRAFT','IN_REVIEW','PUBLISHED','ARCHIVED');
--> statement-breakpoint
CREATE TABLE pilot_rounds (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  objective text NOT NULL DEFAULT '',
  hypothesis text NOT NULL DEFAULT '',
  owner varchar(255) NOT NULL DEFAULT '',
  period_start timestamptz,
  period_end timestamptz,
  status varchar(32) NOT NULL DEFAULT 'ACTIVE',
  change_description text NOT NULL,
  based_on_round_id uuid REFERENCES pilot_rounds(id),
  snapshot jsonb NOT NULL DEFAULT '{}'::jsonb,
  is_synthetic boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES users(id),
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE INDEX pilot_rounds_status_idx ON pilot_rounds (status);
--> statement-breakpoint
CREATE TABLE price_table_versions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version varchar(64) NOT NULL,
  status price_table_status NOT NULL DEFAULT 'DRAFT',
  source text NOT NULL,
  file text,
  collected_by varchar(255),
  reviewed_by varchar(255),
  reviewed_at timestamptz,
  notes text,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX price_table_versions_version_unique ON price_table_versions (version);
--> statement-breakpoint
CREATE TABLE price_entries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  price_table_version_id uuid NOT NULL REFERENCES price_table_versions(id) ON DELETE CASCADE,
  org_id uuid REFERENCES organizations(id) ON DELETE CASCADE,
  brand text NOT NULL,
  model text NOT NULL,
  storage_gb integer NOT NULL,
  grade varchar(2) NOT NULL,
  resale_expected_cents integer NOT NULL,
  source text NOT NULL,
  collected_at timestamptz,
  collected_by varchar(255),
  reviewed_by varchar(255),
  notes text,
  created_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX price_entries_unique ON price_entries (price_table_version_id, brand, model, storage_gb, grade);
--> statement-breakpoint
CREATE INDEX price_entries_version_idx ON price_entries (price_table_version_id);
--> statement-breakpoint
CREATE TABLE feature_flags (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  key varchar(128) NOT NULL,
  enabled boolean NOT NULL DEFAULT false,
  description text,
  updated_at timestamptz NOT NULL DEFAULT now()
);
--> statement-breakpoint
CREATE UNIQUE INDEX feature_flags_key_unique ON feature_flags (key);
--> statement-breakpoint
ALTER TABLE lots ADD COLUMN pilot_round_id uuid REFERENCES pilot_rounds(id);
--> statement-breakpoint
ALTER TABLE lots ADD COLUMN spec_version varchar(32);
--> statement-breakpoint
ALTER TABLE lots ADD COLUMN pricing_config_version varchar(64);
--> statement-breakpoint
ALTER TABLE lots ADD COLUMN price_table_version_id uuid REFERENCES price_table_versions(id);
--> statement-breakpoint
ALTER TABLE lots ADD COLUMN is_synthetic boolean NOT NULL DEFAULT false;

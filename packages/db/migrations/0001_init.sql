-- 0001_init.sql — Desengaveta / Aferi, schema inicial (Fase 0 + Fase 2).
-- Gerado à mão para acompanhar packages/db/src/schema.ts; novas mudanças
-- devem vir de migrations Drizzle (`pnpm --filter @desengaveta/db generate`).
-- Licença do código: Apache-2.0.

-- gen_random_uuid() é nativo do Postgres 13+; sem extensão pgcrypto.

CREATE TYPE org_type AS ENUM ('company', 'partner', 'buyer', 'platform');
CREATE TYPE membership_role AS ENUM ('owner', 'admin', 'member', 'inspector', 'viewer');
CREATE TYPE lot_status AS ENUM (
  'DRAFT','SUBMITTED','PREQUOTED','PREQUOTE_ACCEPTED','COLLECTION_SCHEDULED',
  'RECEIVED','IN_INSPECTION','FINAL_PROPOSAL','ACCEPTED','PARTIALLY_ACCEPTED',
  'REJECTED','SETTLED','CLOSED'
);
CREATE TYPE device_status AS ENUM (
  'PENDING','RECEIVED','IN_INSPECTION','INSPECTED','PRICE_LOCKED','PRICE_ADJUSTED',
  'ACCEPTED','RETURN_REQUESTED','WIPED_CERTIFIED','DESTINED'
);
CREATE TYPE lead_type AS ENUM ('waitlist', 'b2b');
CREATE TYPE mdm_status AS ENUM ('unlocked', 'locked', 'unknown');

-- Tenancy / identidade -------------------------------------------------------
CREATE TABLE organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type org_type NOT NULL,
  name text NOT NULL,
  document varchar(32), -- CNPJ ou documento equivalente, quando informado
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX organizations_type_idx ON organizations (type);

CREATE TABLE users (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  email varchar(255) NOT NULL,
  name text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE memberships (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  role membership_role NOT NULL DEFAULT 'member',
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (user_id, org_id)
);
CREATE INDEX memberships_org_idx ON memberships (org_id);
CREATE INDEX memberships_user_idx ON memberships (user_id);

-- Lotes e aparelhos ----------------------------------------------------------
CREATE TABLE lots (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  partner_org_id uuid REFERENCES organizations (id),
  buyer_org_id uuid REFERENCES organizations (id),
  status lot_status NOT NULL DEFAULT 'DRAFT',
  title text NOT NULL,
  seal_number varchar(64),
  collection_scheduled_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX lots_org_idx ON lots (org_id);
CREATE INDEX lots_status_idx ON lots (status);

CREATE TABLE devices (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id uuid NOT NULL REFERENCES lots (id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  imei varchar(15), -- dado pessoal; ver docs/retention-lgpd.md
  brand text NOT NULL,
  model text NOT NULL,
  storage_gb integer,
  acquired_year integer,
  asset_tag varchar(64),
  cost_center varchar(64),
  status device_status NOT NULL DEFAULT 'PENDING',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX devices_lot_idx ON devices (lot_id);
CREATE INDEX devices_org_idx ON devices (org_id);
CREATE INDEX devices_status_idx ON devices (status);
CREATE INDEX devices_imei_idx ON devices (imei);

CREATE TABLE device_declarations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL REFERENCES devices (id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  declared_grade varchar(2),
  accessories jsonb NOT NULL DEFAULT '[]',
  mdm_status mdm_status NOT NULL DEFAULT 'unknown',
  answers jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX device_declarations_org_idx ON device_declarations (org_id);

-- Vistoria, cotação, proposta, acerto ---------------------------------------
CREATE TABLE inspections (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL REFERENCES devices (id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  inspector_id uuid REFERENCES users (id),
  report jsonb NOT NULL DEFAULT '{}', -- validado contra o schema Aferi Spec
  inspected_grade varchar(2),
  data_wiped boolean NOT NULL DEFAULT false,
  is_final boolean NOT NULL DEFAULT false, -- laudo finalizado é imutável
  content_hash varchar(128),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inspections_org_idx ON inspections (org_id);
CREATE INDEX inspections_device_idx ON inspections (device_id);

CREATE TABLE inspection_photos (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  inspection_id uuid NOT NULL REFERENCES inspections (id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  storage_key text NOT NULL, -- chave no storage S3/MinIO, sem dados pessoais na chave
  label text,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX inspection_photos_org_idx ON inspection_photos (org_id);

CREATE TABLE quotes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL REFERENCES devices (id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  kind varchar(16) NOT NULL DEFAULT 'prequote',
  pricing_config_version varchar(32) NOT NULL,
  breakdown jsonb NOT NULL, -- cascata produzida por @desengaveta/engine
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX quotes_org_idx ON quotes (org_id);
CREATE INDEX quotes_device_idx ON quotes (device_id);

CREATE TABLE proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id uuid NOT NULL REFERENCES lots (id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  status varchar(32) NOT NULL DEFAULT 'DRAFT',
  items jsonb NOT NULL DEFAULT '[]',
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX proposals_org_idx ON proposals (org_id);
CREATE INDEX proposals_lot_idx ON proposals (lot_id);

CREATE TABLE settlements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  lot_id uuid NOT NULL REFERENCES lots (id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  estimated_total integer,
  final_total integer,
  platform_fee integer,
  net_total integer,
  payment_reference varchar(128),
  paid_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX settlements_org_idx ON settlements (org_id);

CREATE TABLE certificates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL REFERENCES devices (id) ON DELETE CASCADE,
  lot_id uuid REFERENCES lots (id),
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  code varchar(64) NOT NULL UNIQUE, -- código público de verificação
  hash varchar(128) NOT NULL,
  qr_url text,
  kind varchar(32) NOT NULL DEFAULT 'wipe',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX certificates_org_idx ON certificates (org_id);

CREATE TABLE destinations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  device_id uuid NOT NULL REFERENCES devices (id) ON DELETE CASCADE,
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  kind varchar(32) NOT NULL, -- resale | parts | recycling
  buyer_org_id uuid REFERENCES organizations (id),
  bid_amount integer,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX destinations_org_idx ON destinations (org_id);

-- Eventos append-only, auditoria, leads, configuração de preços -------------
CREATE TABLE events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entity_type varchar(32) NOT NULL,
  entity_id uuid NOT NULL,
  actor_id uuid REFERENCES users (id),
  actor_role varchar(32),
  org_id uuid NOT NULL REFERENCES organizations (id) ON DELETE CASCADE,
  from_state varchar(64),
  to_state varchar(64),
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
  -- Append-only por convenção de aplicação: nunca UPDATE/DELETE nesta tabela.
);
CREATE INDEX events_org_idx ON events (org_id);
CREATE INDEX events_entity_idx ON events (entity_type, entity_id);
CREATE INDEX events_created_idx ON events (created_at);

CREATE TABLE audit_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid REFERENCES organizations (id) ON DELETE CASCADE,
  actor_id uuid REFERENCES users (id),
  action varchar(128) NOT NULL,
  target_type varchar(64),
  target_id uuid,
  payload jsonb NOT NULL DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_log_org_idx ON audit_log (org_id);

CREATE TABLE leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  type lead_type NOT NULL,
  name text NOT NULL,
  email varchar(255) NOT NULL,
  whatsapp varchar(32),
  device_model text,
  company text,
  role text,
  phone varchar(32),
  quantity integer,
  device_type text,
  notes text,
  consent_text text NOT NULL,
  consent_version varchar(32) NOT NULL,
  consented_at timestamptz NOT NULL,
  honeypot text NOT NULL DEFAULT '',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX leads_type_idx ON leads (type);
CREATE INDEX leads_email_idx ON leads (email);

CREATE TABLE pricing_configs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  version varchar(32) NOT NULL UNIQUE,
  payload jsonb NOT NULL,
  is_active boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

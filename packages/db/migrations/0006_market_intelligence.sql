-- Simulador & Indexador: cache persistente de inteligência de mercado.
-- Espelho relacional do snapshot que o runtime guarda em app_state
-- (store) — TTL de 12h aplicado na camada de serviço. 100% aditiva.
CREATE TABLE IF NOT EXISTS "market_price_snapshots" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "model_key" text NOT NULL,
  "capacity_gb" integer NOT NULL,
  "query" text NOT NULL,
  "min_price_cents" integer NOT NULL,
  "median_price_cents" integer NOT NULL,
  "average_price_cents" integer NOT NULL,
  "max_price_cents" integer NOT NULL,
  "sample_size" integer NOT NULL DEFAULT 0,
  "sources" jsonb NOT NULL DEFAULT '{}'::jsonb,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "market_price_snapshots_model_capacity_unique"
  ON "market_price_snapshots" ("model_key", "capacity_gb");
CREATE INDEX IF NOT EXISTS "market_price_snapshots_created_idx" ON "market_price_snapshots" ("created_at");

CREATE TABLE IF NOT EXISTS "merchant_listing_cache" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  "snapshot_id" uuid REFERENCES "market_price_snapshots" ("id") ON DELETE CASCADE,
  "model_key" text NOT NULL,
  "company_name" text NOT NULL,
  "listing_title" text NOT NULL,
  "price_cents" integer,
  "condition" varchar(32) NOT NULL,
  "url" text NOT NULL,
  "logo_domain" varchar(255) NOT NULL,
  "source" varchar(32) NOT NULL,
  "created_at" timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS "merchant_listing_cache_model_idx" ON "merchant_listing_cache" ("model_key");

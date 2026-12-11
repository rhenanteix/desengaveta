import { sql } from "drizzle-orm";
import {
  boolean,
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
  type AnyPgColumn,
} from "drizzle-orm/pg-core";

// ---------------------------------------------------------------------------
// Enums
// ---------------------------------------------------------------------------

export const orgTypeEnum = pgEnum("org_type", ["company", "partner", "buyer", "platform"]);
export const membershipRoleEnum = pgEnum("membership_role", [
  "owner",
  "admin",
  "member",
  "inspector",
  "viewer",
]);
export const lotStatusEnum = pgEnum("lot_status", [
  "DRAFT",
  "SUBMITTED",
  "PREQUOTED",
  "PREQUOTE_ACCEPTED",
  "COLLECTION_SCHEDULED",
  "RECEIVED",
  "IN_INSPECTION",
  "FINAL_PROPOSAL",
  "ACCEPTED",
  "PARTIALLY_ACCEPTED",
  "REJECTED",
  "SETTLED",
  "CLOSED",
]);
export const deviceStatusEnum = pgEnum("device_status", [
  "PENDING",
  "RECEIVED",
  "IN_INSPECTION",
  "INSPECTED",
  "PRICE_LOCKED",
  "PRICE_ADJUSTED",
  "ACCEPTED",
  "RETURN_REQUESTED",
  "WIPED_CERTIFIED",
  "DESTINED",
]);
export const leadTypeEnum = pgEnum("lead_type", ["waitlist", "b2b", "contact", "newsletter"]);
export const mdmStatusEnum = pgEnum("mdm_status", ["unlocked", "locked", "unknown"]);

// ---------------------------------------------------------------------------
// Tenancy / identity
// ---------------------------------------------------------------------------

export const organizations = pgTable(
  "organizations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: orgTypeEnum("type").notNull(),
    name: text("name").notNull(),
    /** CNPJ or equivalent document, stored only when the org provides it. */
    document: varchar("document", { length: 32 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("organizations_type_idx").on(t.type)],
);

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  email: varchar("email", { length: 255 }).notNull(),
  name: text("name"),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
});

export const memberships = pgTable(
  "memberships",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    role: membershipRoleEnum("role").notNull().default("member"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("memberships_user_org_unique").on(t.userId, t.orgId),
    index("memberships_org_idx").on(t.orgId),
    index("memberships_user_idx").on(t.userId),
  ],
);

// ---------------------------------------------------------------------------
// Lots and devices
// ---------------------------------------------------------------------------

export const lots = pgTable(
  "lots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    partnerOrgId: uuid("partner_org_id").references(() => organizations.id),
    buyerOrgId: uuid("buyer_org_id").references(() => organizations.id),
    status: lotStatusEnum("status").notNull().default("DRAFT"),
    title: text("title").notNull(),
    /** Operação B2B (0005): slug público do book e hash do lote. */
    slug: text("slug"),
    batchHash: varchar("batch_hash", { length: 128 }),
    /** Fase 3.3: rodada do piloto e versões congeladas no envio. */
    pilotRoundId: uuid("pilot_round_id").references(() => pilotRounds.id),
    specVersion: varchar("spec_version", { length: 32 }),
    pricingConfigVersion: varchar("pricing_config_version", { length: 64 }),
    priceTableVersionId: uuid("price_table_version_id").references(() => priceTableVersions.id),
    isSynthetic: boolean("is_synthetic").notNull().default(false),
    sealNumber: varchar("seal_number", { length: 64 }),
    collectionScheduledAt: timestamp("collection_scheduled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("lots_org_idx").on(t.orgId),
    index("lots_status_idx").on(t.status),
    uniqueIndex("lots_slug_unique").on(t.slug).where(sql`slug is not null`),
    uniqueIndex("lots_batch_hash_unique").on(t.batchHash).where(sql`batch_hash is not null`),
  ],
);

export const devices = pgTable(
  "devices",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lotId: uuid("lot_id")
      .notNull()
      .references(() => lots.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    imei: varchar("imei", { length: 15 }),
    brand: text("brand").notNull(),
    model: text("model").notNull(),
    storageGb: integer("storage_gb"),
    acquiredYear: integer("acquired_year"),
    assetTag: varchar("asset_tag", { length: 64 }),
    costCenter: varchar("cost_center", { length: 64 }),
    /** Operação B2B (0005): validação Luhn na ingestão e observação da planilha. */
    imeiValid: boolean("imei_valid"),
    observation: text("observation"),
    status: deviceStatusEnum("status").notNull().default("PENDING"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("devices_lot_idx").on(t.lotId),
    index("devices_org_idx").on(t.orgId),
    index("devices_status_idx").on(t.status),
    index("devices_imei_idx").on(t.imei),
  ],
);

export const deviceDeclarations = pgTable(
  "device_declarations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    declaredGrade: varchar("declared_grade", { length: 2 }),
    accessories: jsonb("accessories").$type<string[]>().default([]),
    mdmStatus: mdmStatusEnum("mdm_status").notNull().default("unknown"),
    answers: jsonb("answers").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("device_declarations_org_idx").on(t.orgId)],
);

// ---------------------------------------------------------------------------
// Inspection, quotes, proposals, settlement
// ---------------------------------------------------------------------------

export const inspections = pgTable(
  "inspections",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    inspectorId: uuid("inspector_id").references(() => users.id),
    /** Full report payload, validated against the Aferi Spec inspection-report schema. */
    report: jsonb("report").$type<Record<string, unknown>>().notNull().default({}),
    inspectedGrade: varchar("inspected_grade", { length: 2 }),
    dataWiped: boolean("data_wiped").notNull().default(false),
    /** Operação B2B (0005): bancada detalhada — bateria %, peças originais, método NIST. */
    batteryHealthPct: integer("battery_health_pct"),
    originalParts: boolean("original_parts"),
    wipeMethod: varchar("wipe_method", { length: 32 }),
    wipedAt: timestamp("wiped_at", { withTimezone: true }),
    isFinal: boolean("is_final").notNull().default(false),
    contentHash: varchar("content_hash", { length: 128 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("inspections_org_idx").on(t.orgId), index("inspections_device_idx").on(t.deviceId)],
);

export const inspectionPhotos = pgTable(
  "inspection_photos",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    inspectionId: uuid("inspection_id")
      .notNull()
      .references(() => inspections.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    storageKey: text("storage_key").notNull(),
    label: text("label"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("inspection_photos_org_idx").on(t.orgId)],
);

export const quotes = pgTable(
  "quotes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 16 }).notNull().default("prequote"),
    pricingConfigVersion: varchar("pricing_config_version", { length: 32 }).notNull(),
    /** Deterministic breakdown produced by @desengaveta/engine. */
    breakdown: jsonb("breakdown").$type<Record<string, unknown>>().notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("quotes_org_idx").on(t.orgId), index("quotes_device_idx").on(t.deviceId)],
);

export const proposals = pgTable(
  "proposals",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lotId: uuid("lot_id")
      .notNull()
      .references(() => lots.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    status: varchar("status", { length: 32 }).notNull().default("DRAFT"),
    items: jsonb("items").$type<Record<string, unknown>[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("proposals_org_idx").on(t.orgId), index("proposals_lot_idx").on(t.lotId)],
);

export const settlements = pgTable(
  "settlements",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lotId: uuid("lot_id")
      .notNull()
      .references(() => lots.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    estimatedTotal: integer("estimated_total"),
    finalTotal: integer("final_total"),
    platformFee: integer("platform_fee"),
    netTotal: integer("net_total"),
    paymentReference: varchar("payment_reference", { length: 128 }),
    paidAt: timestamp("paid_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("settlements_org_idx").on(t.orgId)],
);

export const certificates = pgTable(
  "certificates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    lotId: uuid("lot_id").references(() => lots.id),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    code: varchar("code", { length: 64 }).notNull(),
    hash: varchar("hash", { length: 128 }).notNull(),
    qrUrl: text("qr_url"),
    kind: varchar("kind", { length: 32 }).notNull().default("wipe"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("certificates_code_unique").on(t.code),
    index("certificates_org_idx").on(t.orgId),
  ],
);

export const destinations = pgTable(
  "destinations",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    deviceId: uuid("device_id")
      .notNull()
      .references(() => devices.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 32 }).notNull(),
    buyerOrgId: uuid("buyer_org_id").references(() => organizations.id),
    bidAmount: integer("bid_amount"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("destinations_org_idx").on(t.orgId)],
);

// ---------------------------------------------------------------------------
// Events (append-only), audit, leads, pricing configs
// ---------------------------------------------------------------------------

export const events = pgTable(
  "events",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    entityType: varchar("entity_type", { length: 32 }).notNull(),
    entityId: uuid("entity_id").notNull(),
    actorId: uuid("actor_id").references(() => users.id),
    actorRole: varchar("actor_role", { length: 32 }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fromState: varchar("from_state", { length: 64 }),
    toState: varchar("to_state", { length: 64 }),
    payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("events_org_idx").on(t.orgId),
    index("events_entity_idx").on(t.entityType, t.entityId),
    index("events_created_idx").on(t.createdAt),
  ],
);

export const auditLog = pgTable(
  "audit_log",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    actorId: uuid("actor_id").references(() => users.id),
    action: varchar("action", { length: 128 }).notNull(),
    targetType: varchar("target_type", { length: 64 }),
    targetId: uuid("target_id"),
    payload: jsonb("payload").$type<Record<string, unknown>>().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("audit_log_org_idx").on(t.orgId)],
);

export const leads = pgTable(
  "leads",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    type: leadTypeEnum("type").notNull(),
    name: text("name").notNull(),
    email: varchar("email", { length: 255 }).notNull(),
    whatsapp: varchar("whatsapp", { length: 32 }),
    deviceModel: text("device_model"),
    company: text("company"),
    role: text("role"),
    phone: varchar("phone", { length: 32 }),
    quantity: integer("quantity"),
    deviceType: text("device_type"),
    notes: text("notes"),
    /** Landing contact form: who is talking to us. */
    audience: varchar("audience", { length: 16 }),
    message: text("message"),
    consentText: text("consent_text").notNull(),
    consentVersion: varchar("consent_version", { length: 32 }).notNull(),
    consentedAt: timestamp("consented_at", { withTimezone: true }).notNull(),
    honeypot: text("honeypot").default(""),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("leads_type_idx").on(t.type), index("leads_email_idx").on(t.email)],
);

export const pricingConfigs = pgTable(
  "pricing_configs",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    version: varchar("version", { length: 32 }).notNull(),
    payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
    isActive: boolean("is_active").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("pricing_configs_version_unique").on(t.version)],
);

// ---------------------------------------------------------------------------
// Fase 3 — piloto real: rodadas, versões de preço e feature flags.
// Espelha apps/web/src/lib/{store,price-versions}.ts (store em memória é o
// runtime do MVP; quando o web ligar no Postgres, estas tabelas são o destino).
// ---------------------------------------------------------------------------

export const priceTableStatusEnum = pgEnum("price_table_status", [
  "DRAFT",
  "IN_REVIEW",
  "PUBLISHED",
  "ARCHIVED",
]);

export const pilotRounds = pgTable(
  "pilot_rounds",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    name: text("name").notNull(),
    objective: text("objective").notNull().default(""),
    hypothesis: text("hypothesis").notNull().default(""),
    owner: varchar("owner", { length: 255 }).notNull().default(""),
    periodStart: timestamp("period_start", { withTimezone: true }),
    periodEnd: timestamp("period_end", { withTimezone: true }),
    status: varchar("status", { length: 32 }).notNull().default("ACTIVE"),
    changeDescription: text("change_description").notNull(),
    basedOnRoundId: uuid("based_on_round_id").references((): AnyPgColumn => pilotRounds.id),
    /** Snapshot copiado da vigente na criação (spec/pricing/tabela). */
    snapshot: jsonb("snapshot").$type<Record<string, unknown>>().notNull().default({}),
    isSynthetic: boolean("is_synthetic").notNull().default(false),
    createdBy: uuid("created_by").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("pilot_rounds_status_idx").on(t.status)],
);

export const priceTableVersions = pgTable(
  "price_table_versions",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    version: varchar("version", { length: 64 }).notNull(),
    status: priceTableStatusEnum("status").notNull().default("DRAFT"),
    source: text("source").notNull(),
    file: text("file"),
    collectedBy: varchar("collected_by", { length: 255 }),
    reviewedBy: varchar("reviewed_by", { length: 255 }),
    reviewedAt: timestamp("reviewed_at", { withTimezone: true }),
    notes: text("notes"),
    isActive: boolean("is_active").notNull().default(false),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("price_table_versions_version_unique").on(t.version)],
);

export const priceEntries = pgTable(
  "price_entries",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    priceTableVersionId: uuid("price_table_version_id")
      .notNull()
      .references(() => priceTableVersions.id, { onDelete: "cascade" }),
    orgId: uuid("org_id").references(() => organizations.id, { onDelete: "cascade" }),
    brand: text("brand").notNull(),
    model: text("model").notNull(),
    storageGb: integer("storage_gb").notNull(),
    grade: varchar("grade", { length: 2 }).notNull(),
    /** Centavos de BRL (inteiro), para não perder precisão monetária. */
    resaleExpectedCents: integer("resale_expected_cents").notNull(),
    source: text("source").notNull(),
    collectedAt: timestamp("collected_at", { withTimezone: true }),
    collectedBy: varchar("collected_by", { length: 255 }),
    reviewedBy: varchar("reviewed_by", { length: 255 }),
    notes: text("notes"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("price_entries_unique").on(
      t.priceTableVersionId,
      t.brand,
      t.model,
      t.storageGb,
      t.grade,
    ),
    index("price_entries_version_idx").on(t.priceTableVersionId),
  ],
);

export const featureFlags = pgTable(
  "feature_flags",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    key: varchar("key", { length: 128 }).notNull(),
    enabled: boolean("enabled").notNull().default(false),
    description: text("description"),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [uniqueIndex("feature_flags_key_unique").on(t.key)],
);
// App state snapshot (MVP persistence — PR #4 reconciliada)
// ---------------------------------------------------------------------------

/**
 * Snapshot durável do estado da aplicação web (store + sessões), gravado
 * via Drizzle quando DATABASE_URL está presente. É a ponte do MVP: o
 * domínio continua no store em memória, mas nada se perde ao reiniciar.
 * Leads também são espelhados na tabela relacional `leads`. A migração
 * completa entidade a entidade para as tabelas relacionais acima é o
 * passo seguinte (ver docs/deploy.md e ADR 0010).
 */
export const appState = pgTable("app_state", {
  key: varchar("key", { length: 64 }).primaryKey(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

/**
 * Operação B2B (migration 0005_batch_operations) — espelho Drizzle das
 * tabelas da operação de 30 dias. O runtime do piloto segue na store +
 * snapshot app_state (ADR 0012); estas tabelas são o destino relacional.
 */
export const batchCertificates = pgTable(
  "batch_certificates",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lotId: uuid("lot_id")
      .notNull()
      .references(() => lots.id, { onDelete: "cascade" }),
    responsibleOrgId: uuid("responsible_org_id").references(() => organizations.id),
    code: varchar("code", { length: 64 }).notNull(),
    hash: varchar("hash", { length: 128 }).notNull(),
    batchHash: varchar("batch_hash", { length: 128 }).notNull(),
    standard: varchar("standard", { length: 32 }).notNull().default("NIST 800-88"),
    imeisSnapshot: jsonb("imeis_snapshot").$type<string[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("batch_certificates_code_unique").on(t.code),
    uniqueIndex("batch_certificates_batch_hash_unique").on(t.batchHash),
    index("batch_certificates_lot_idx").on(t.lotId),
  ],
);

export const batchImports = pgTable(
  "batch_imports",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    lotId: uuid("lot_id")
      .notNull()
      .references(() => lots.id, { onDelete: "cascade" }),
    orgId: uuid("org_id")
      .notNull()
      .references(() => organizations.id, { onDelete: "cascade" }),
    fileName: text("file_name").notNull(),
    format: varchar("format", { length: 8 }).notNull(),
    rowsTotal: integer("rows_total").notNull().default(0),
    rowsValid: integer("rows_valid").notNull().default(0),
    rowsInvalid: integer("rows_invalid").notNull().default(0),
    errors: jsonb("errors").$type<Record<string, unknown>[]>().notNull().default([]),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("batch_imports_lot_idx").on(t.lotId)],
);

export const transactionHistory = pgTable(
  "transaction_history",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    settlementId: uuid("settlement_id"),
    lotId: uuid("lot_id")
      .notNull()
      .references(() => lots.id, { onDelete: "cascade" }),
    deviceId: uuid("device_id").references(() => devices.id, { onDelete: "set null" }),
    modelKey: text("model_key").notNull(),
    grade: varchar("grade", { length: 2 }).notNull(),
    unitPriceCents: integer("unit_price_cents").notNull(),
    soldAt: timestamp("sold_at", { withTimezone: true }).notNull().defaultNow(),
    source: varchar("source", { length: 32 }).notNull().default("settlement"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    index("transaction_history_model_grade_idx").on(t.modelKey, t.grade),
    index("transaction_history_lot_idx").on(t.lotId),
  ],
);

/**
 * Market intelligence (migration 0006) — cache persistente do indexador.
 * O runtime do piloto lê/escreve via snapshot app_state; estas tabelas são
 * o destino relacional (TTL de 12h na camada de serviço).
 */
export const marketPriceSnapshots = pgTable(
  "market_price_snapshots",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    modelKey: text("model_key").notNull(),
    capacityGb: integer("capacity_gb").notNull(),
    query: text("query").notNull(),
    minPriceCents: integer("min_price_cents").notNull(),
    medianPriceCents: integer("median_price_cents").notNull(),
    averagePriceCents: integer("average_price_cents").notNull(),
    maxPriceCents: integer("max_price_cents").notNull(),
    sampleSize: integer("sample_size").notNull().default(0),
    sources: jsonb("sources").$type<Record<string, boolean>>().notNull().default({}),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [
    uniqueIndex("market_price_snapshots_model_capacity_unique").on(t.modelKey, t.capacityGb),
    index("market_price_snapshots_created_idx").on(t.createdAt),
  ],
);

export const merchantListingCache = pgTable(
  "merchant_listing_cache",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    snapshotId: uuid("snapshot_id").references(() => marketPriceSnapshots.id, {
      onDelete: "cascade",
    }),
    modelKey: text("model_key").notNull(),
    companyName: text("company_name").notNull(),
    listingTitle: text("listing_title").notNull(),
    priceCents: integer("price_cents"),
    condition: varchar("condition", { length: 32 }).notNull(),
    url: text("url").notNull(),
    logoDomain: varchar("logo_domain", { length: 255 }).notNull(),
    source: varchar("source", { length: 32 }).notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("merchant_listing_cache_model_idx").on(t.modelKey)],
);

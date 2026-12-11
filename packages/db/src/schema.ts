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
    sealNumber: varchar("seal_number", { length: 64 }),
    collectionScheduledAt: timestamp("collection_scheduled_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("lots_org_idx").on(t.orgId), index("lots_status_idx").on(t.status)],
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
// App state snapshot (MVP persistence)
// ---------------------------------------------------------------------------

/**
 * Snapshot durável do estado da aplicação web (store + sessões), gravado
 * via Drizzle quando DATABASE_URL está presente. É a ponte do MVP: o
 * domínio continua no store em memória, mas nada se perde ao reiniciar.
 * Leads também são espelhados na tabela relacional `leads`. A migração
 * completa entidade a entidade para as tabelas relacionais acima é o
 * passo seguinte (ver docs/deploy.md e ADR 0008).
 */
export const appState = pgTable("app_state", {
  key: varchar("key", { length: 64 }).primaryKey(),
  payload: jsonb("payload").$type<Record<string, unknown>>().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

// Store em memória do MVP (Fase 0 + Fase 2).
// TODA leitura de dados de negócio filtra por orgId — o isolamento
// multi-tenant vive aqui e é coberto por testes do integrador.
// Eventos são append-only: cada transição gera um evento com quem,
// quando, estado anterior, novo estado e payload.
// Quando o banco real (packages/db) estiver ligado, esta camada é
// substituída pela camada de acesso a dados — a API não muda.
import { createHash, randomBytes, randomUUID, timingSafeEqual } from "crypto";
import {
  quote,
  diffDeclaredVsInspected,
  applyPriceLock,
  gradeFromAnswers,
} from "@desengaveta/engine";
import { transition } from "@desengaveta/workflow";
import {
  loadPrices,
  loadPricingConfig,
  isPricesVerified,
  findModel,
  type Grade,
  type PricesData,
  type PricingConfig,
} from "./prices";
import {
  SPEC_VERSION,
  deriveVerified,
  getActivePriceVersion,
  loadPriceTableRegistry,
} from "./price-versions";
import {
  CHECK_SOURCE_LABEL,
  CHECK_STATUS_LABEL,
  DEMO_PASSPORT_CODE,
  evaluateSealChecklist,
  gradeLabel,
  isCheckExpired,
  isValidImei,
  latestCheck,
  maskImeiDigits,
  normalizeImei,
  passportHash,
  warrantyText,
  type DevicePassport,
  type OfficialCheckSource,
  type ProvenanceCheck,
  type RecordableCheckStatus,
  type RepairRecord,
  type SealChecklist,
} from "./provenance";
import { loadTrustPolicy } from "./trust-policy";
import {
  claimWithinDeadline,
  loadWarrantyTerms,
  warrantyDeadlines,
  warrantyTermsHash,
  type ClaimKind,
  type ClaimStatus,
} from "./warranty";

export type { DevicePassport, ProvenanceCheck, RepairRecord, SealChecklist };

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------
export type OrgType = "platform" | "company" | "partner" | "buyer";
export type Role = "admin" | "company" | "partner" | "buyer";

export interface Organization {
  id: string;
  name: string;
  type: OrgType;
  email: string;
  createdAt: string;
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  orgId: string;
  orgType: OrgType;
  role: Role;
}

export interface ConsentRecord {
  text: string;
  version: string;
  at: string;
}

export type LeadKind = "waitlist" | "b2b" | "contact" | "newsletter";

export interface Lead {
  id: string;
  kind: LeadKind;
  /** Quem está falando com a gente (formulário de contato da landing). */
  audience?: "person" | "company" | "buyer" | "partner";
  name?: string;
  company?: string;
  role?: string;
  email: string;
  phone?: string;
  whatsapp?: string;
  model?: string;
  quantity?: number;
  deviceType?: string;
  notes?: string;
  consent: ConsentRecord;
  createdAt: string;
}

export type LotState =
  | "DRAFT"
  | "SUBMITTED"
  | "PREQUOTED"
  | "PREQUOTE_ACCEPTED"
  | "COLLECTION_SCHEDULED"
  | "RECEIVED"
  | "IN_INSPECTION"
  | "FINAL_PROPOSAL"
  | "ACCEPTED"
  | "PARTIALLY_ACCEPTED"
  | "REJECTED"
  | "SETTLED"
  | "CLOSED";

export type DeviceState =
  | "PENDING"
  | "RECEIVED"
  | "IN_INSPECTION"
  | "INSPECTED"
  | "PRICE_LOCKED"
  | "PRICE_ADJUSTED"
  | "ACCEPTED"
  | "RETURN_REQUESTED"
  | "WIPED_CERTIFIED"
  | "DESTINED";

export type MdmStatus = "unlocked" | "locked" | "unknown";

/** Versões que um lote carrega (Fase 3.3): provisórias até o envio;
 *  no envio são CONGELADAS (imutáveis) para comparabilidade entre rodadas. */
export interface LotVersionSnapshot {
  specVersion: string;
  pricingConfigVersion: string;
  priceTableVersion: string;
  priceTableVerified: boolean;
}

export interface FrozenLotVersions extends LotVersionSnapshot {
  pilotRoundId: string | null;
  frozenAt: string;
}

/** Rodada do piloto (Fase 3.3): nome, período, objetivo, hipótese,
 *  responsável e a descrição obrigatória da mudança. A configuração é
 *  COPIADA da vigente no momento da criação (snapshot) — nunca editada
 *  retroativamente. */
export interface PilotRound {
  id: string;
  name: string;
  objective: string;
  hypothesis: string;
  owner: string;
  periodStart?: string;
  periodEnd?: string;
  status: "PLANNED" | "ACTIVE" | "CLOSED";
  changeDescription: string;
  basedOnRoundId: string | null;
  snapshot: LotVersionSnapshot & { pricingConfig: PricingConfig };
  isSynthetic: boolean;
  createdAt: string;
  createdBy: string;
}

export interface LotDevice {
  id: string;
  lotId: string;
  imei: string;
  brand: string;
  model: string;
  storageGb: number;
  acquiredYear?: number;
  declaredGrade?: Grade;
  accessories?: string;
  mdmStatus: MdmStatus;
  assetTag?: string;
  costCenter?: string;
  /** Operação B2B (M2): IMEI validado por Luhn na ingestão; observação livre da planilha. */
  imeiValid?: boolean;
  observation?: string;
  state: DeviceState;
  imeiMismatch?: boolean;
  imeiRead?: string;
  prequote?: EngineQuote | null;
  inspectedGrade?: Grade;
  finalPrice?: number;
  decision?: "accepted" | "rejected";
  destination?: "resale" | "parts" | "recycling";
  /** Procedência verificável (confiança radical): todos opcionais e
   *  retrocompatíveis com snapshots antigos. */
  imei2?: string;
  invoiceNumber?: string;
  invoiceAbsentDeclared?: boolean;
  provenanceChecks?: ProvenanceCheck[];
  repairs?: RepairRecord[];
  passport?: DevicePassport;
  /** API v1: fotos enviadas (EXIF removido), garantia aceita/venda/claims. */
  photos?: DevicePhoto[];
  warrantyAcceptances?: WarrantyAcceptance[];
  warrantySale?: WarrantySale;
  warrantyClaims?: WarrantyClaim[];
}

export type PhotoCategory =
  | "frente" | "verso" | "bordas" | "tela-ligada" | "imei" | "evidencia-consulta" | "outro";

export interface DevicePhoto {
  id: string;
  deviceId: string;
  category: PhotoCategory;
  format: "jpeg" | "png" | "webp";
  contentType: string;
  /** Chave no storage (derivada de ids, nunca do cliente). */
  storageKey: string;
  sha256: string;
  bytes: number;
  metadataRemoved: boolean;
  uploadedAt: string;
  uploadedByOrgId: string;
}

export interface WarrantyAcceptance {
  id: string;
  termsVersion: string;
  termsHash: string;
  acceptedAt: string;
  acceptedByOrgId: string;
  acceptedByLabel: string;
  ip?: string;
  userAgent?: string;
  synthetic?: boolean;
}

export interface WarrantySale {
  soldAt: string;
  regretEndsAt: string;
  warrantyEndsAt: string;
  registeredAt: string;
  registeredByOrgId: string;
}

export interface WarrantyClaim {
  id: string;
  kind: ClaimKind;
  description: string;
  status: ClaimStatus;
  openedAt: string;
  openedByOrgId: string;
  withinDeadline: boolean;
  resolution?: string;
  updatedAt: string;
}

export type ApiScope = "provenance:write" | "photos:write" | "warranty:write" | "passport:read";
export const API_SCOPES: ApiScope[] = [
  "provenance:write", "photos:write", "warranty:write", "passport:read",
];

export interface ApiKeyRecord {
  id: string;
  orgId: string;
  name: string;
  /** Prefixo visível (ex. dg_live_ab12cd34) — o segredo nunca é guardado. */
  prefix: string;
  keyHash: string;
  scopes: ApiScope[];
  createdAt: string;
  createdBy: string;
  lastUsedAt?: string;
  revokedAt?: string;
}

export interface IdempotencyRecord {
  /** escopo = orgId + rota + chave do cliente */
  id: string;
  requestHash: string;
  status: number;
  responseJson: string;
  createdAt: string;
}

export interface Lot {
  id: string;
  code: string;
  name: string;
  orgId: string;
  state: LotState;
  /** Operação B2B (M4): URL pública compartilhável /b2b/lotes/[slug] e hash do lote. */
  slug?: string;
  batchHash?: string;
  partnerOrgId?: string;
  collection?: { scheduledAt?: string; seal?: string; volume?: string };
  pilotRoundId?: string;
  isSynthetic: boolean;
  /** Versões provisórias (da rodada ou da vigente) até o envio. */
  snapshot?: LotVersionSnapshot;
  /** Congelado no envio (submit): imutável a partir daí. */
  frozenVersions?: FrozenLotVersions;
  createdAt: string;
}

export interface EngineQuote {
  min: number;
  expected: number;
  max: number;
  currency: "BRL";
  grade: Grade;
  breakdown: {
    resaleExpected: number;
    logistics: number;
    expectedRepair: number;
    warranty: number;
    taxes: number;
    margin: number;
    offered: number;
  };
  assumptions: string[];
  verified: boolean;
}

export type WipeMethod = "nist-800-88-purge" | "nist-800-88-clear" | "factory-reset" | "other";

export interface InspectionInput {
  gradesByArea: Record<string, Grade>;
  tests: Record<string, boolean>;
  photos: string[];
  imeiRead: string;
  locks: { icloud: boolean; google: boolean; mdm: boolean };
  replacedParts: boolean;
  replacedPartsDetail?: string;
  liquidDamage: boolean;
  wiped: boolean;
  /** Operação B2B (M3): saúde da bateria medida (%), peças originais e método de sanitização. */
  batteryHealthPct?: number;
  /** Procedência: ciclos de bateria (quando o aparelho informa) e foto
   *  do IMEI na tela (*#06#). */
  batteryCycles?: number;
  imeiPhotoUrl?: string;
  originalParts?: boolean;
  wipeMethod?: WipeMethod;
  notes?: string;
  inspectorName: string;
}

export interface Inspection extends InspectionInput {
  id: string;
  deviceId: string;
  lotId: string;
  grade: Grade;
  finalized: boolean;
  createdAt: string;
  finalizedAt?: string;
  reportHash?: string;
  answers: Record<string, string>;
}

export interface ProposalItem {
  deviceId: string;
  label: string;
  declaredGrade?: Grade;
  inspectedGrade?: Grade;
  preAccepted?: number;
  finalPrice: number;
  locked: boolean;
  reason: string;
  diffs: { criterion: string; declared: string; inspected: string }[];
  decision?: "accepted" | "rejected";
}

export interface Proposal {
  id: string;
  lotId: string;
  items: ProposalItem[];
  createdAt: string;
}

export interface Settlement {
  id: string;
  lotId: string;
  estimatedTotal: number;
  finalTotal: number;
  platformFee: number;
  netAmount: number;
  paymentRef?: string;
  paidAt?: string;
  createdAt: string;
}

export interface Certificate {
  code: string;
  hash: string;
  lotId: string;
  lotCode: string;
  companyName: string;
  deviceIds: string[];
  deviceLabels: string[];
  type: "wipe" | "destination";
  destination?: string;
  issuedAt: string;
  issuedBy: string;
}

export interface Bid {
  id: string;
  lotId: string;
  buyerOrgId: string;
  buyerEmail: string;
  amount: number;
  message?: string;
  createdAt: string;
}

// ---------------------------------------------------------------------------
// Operação B2B (30 dias): certificado de lote, auditoria de importação e
// ledger de transações que alimenta o Índice Desengaveta (M1/M4).
// ---------------------------------------------------------------------------

/** Mapeamento — sem renomear enums — dos estados internos para a
 *  nomenclatura operacional pedida no piloto B2B. */
export const LOT_OPS_STATUS: Record<LotState, "PENDING_INSPECTION" | "IN_INSPECTION" | "INSPECTED" | "SOLD"> = {
  DRAFT: "PENDING_INSPECTION",
  SUBMITTED: "PENDING_INSPECTION",
  PREQUOTED: "PENDING_INSPECTION",
  PREQUOTE_ACCEPTED: "PENDING_INSPECTION",
  COLLECTION_SCHEDULED: "PENDING_INSPECTION",
  RECEIVED: "IN_INSPECTION",
  IN_INSPECTION: "IN_INSPECTION",
  FINAL_PROPOSAL: "INSPECTED",
  ACCEPTED: "INSPECTED",
  PARTIALLY_ACCEPTED: "INSPECTED",
  REJECTED: "INSPECTED",
  SETTLED: "SOLD",
  CLOSED: "SOLD",
};

export function opsStatusOfLot(lot: Lot): string {
  return LOT_OPS_STATUS[lot.state];
}

export interface BatchCertificate {
  id: string;
  lotId: string;
  code: string;
  /** Hash público do lote — chave da rota /certificado/[batchHash]. */
  batchHash: string;
  hash: string;
  standard: "NIST 800-88";
  responsibleOrgId: string;
  responsibleName: string;
  imeis: string[];
  deviceCount: number;
  issuedAt: string;
  issuedBy: string;
}

export interface ImportBatchRecord {
  id: string;
  lotId: string;
  fileName: string;
  format: "csv" | "xlsx";
  totalRows: number;
  validRows: number;
  invalidRows: number;
  errors: { row: number; field: string; message: string }[];
  importedAt: string;
  importedBy: string;
}

export interface TransactionRecord {
  id: string;
  settlementId: string;
  lotId: string;
  deviceId: string;
  modelKey: string;
  grade: Grade;
  unitPriceCents: number;
  soldAt: string;
  source: "settlement";
}

export interface StoreEvent {
  id: string;
  entityType: string;
  entityId: string;
  actorId: string;
  actorRole: string;
  orgId: string;
  from: string | null;
  to: string;
  at: string;
  payload: Record<string, unknown>;
}

export interface Actor {
  actorId: string;
  actorRole: string;
  orgId: string;
}

// ---------------------------------------------------------------------------
// Estado em memória
// ---------------------------------------------------------------------------
// O estado vive em `globalThis`: no `next dev`, compilar uma rota pela
// primeira vez reavalia os módulos compartilhados e um Map no nível do
// módulo seria zerado — sessões sumiam e lotes criados na UI desapareciam.
// O singleton global sobrevive à reavaliação. (Em produção, o caminho é
// Postgres via packages/db; este store é o fallback de dev/teste.)
type DbState = {
  orgs: Map<string, Organization>;
  users: Map<string, SessionUser>;
  leads: Map<string, Lead>;
  lots: Map<string, Lot>;
  devices: Map<string, LotDevice>;
  inspections: Map<string, Inspection>;
  proposals: Map<string, Proposal>;
  prequotes: Map<string, PrequoteResult>;
  settlements: Map<string, Settlement>;
  certificates: Map<string, Certificate>;
  rounds: Map<string, PilotRound>;
  bids: Bid[];
  events: StoreEvent[];
  /** Operação B2B: certificados de lote (por hash), ledger e auditoria de importação. */
  batchCertificates: Map<string, BatchCertificate>;
  transactions: TransactionRecord[];
  importBatches: ImportBatchRecord[];
  apiKeys: Map<string, ApiKeyRecord>;
  idempotency: Map<string, IdempotencyRecord>;
  seeded: boolean;
  lotCounter: number;
};

const globalStore = globalThis as unknown as { __desengavetaDb?: DbState };

const db: DbState =
  globalStore.__desengavetaDb ??
  (globalStore.__desengavetaDb = {
    orgs: new Map<string, Organization>(),
    users: new Map<string, SessionUser>(),
    leads: new Map<string, Lead>(),
    lots: new Map<string, Lot>(),
    devices: new Map<string, LotDevice>(),
    inspections: new Map<string, Inspection>(),
    proposals: new Map<string, Proposal>(),
    prequotes: new Map<string, PrequoteResult>(),
    settlements: new Map<string, Settlement>(),
    certificates: new Map<string, Certificate>(),
    rounds: new Map<string, PilotRound>(),
    bids: [] as Bid[],
    events: [] as StoreEvent[],
    batchCertificates: new Map<string, BatchCertificate>(),
    transactions: [] as TransactionRecord[],
    importBatches: [] as ImportBatchRecord[],
    apiKeys: new Map<string, ApiKeyRecord>(),
    idempotency: new Map<string, IdempotencyRecord>(),
    seeded: false,
    lotCounter: 0,
  });

// `seeded`/`lotCounter` vivem no singleton global (ver acima): ler e
// escrever sempre via `db`, nunca via cópia local.

function nowIso(): string {
  return new Date().toISOString();
}

function actorOf(user: SessionUser): Actor {
  // O usuário admin do web é o operador da plataforma: na máquina de
  // estados, as ações da plataforma usam o papel "platform".
  return {
    actorId: user.id,
    actorRole: user.role === "admin" ? "platform" : user.role,
    orgId: user.orgId,
  };
}

function appendEvent(
  entityType: string,
  entityId: string,
  actor: Actor,
  from: string | null,
  to: string,
  payload: Record<string, unknown> = {},
): StoreEvent {
  const event: StoreEvent = {
    id: randomUUID(),
    entityType,
    entityId,
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    orgId: actor.orgId,
    from,
    to,
    at: nowIso(),
    payload,
  };
  db.events.push(event);
  return event;
}

/** Aplica uma transição da máquina de estados e registra o evento. */
function applyTransition(
  entityType: string,
  entityId: string,
  current: string,
  to: string,
  actor: Actor,
  payload: Record<string, unknown> = {},
): StoreEvent {
  const result = transition(current as never, to as never, actor as never, payload as never) as {
    state: string;
    event: StoreEvent;
  };
  // O workflow devolve o evento; garante os campos do nosso formato.
  const event: StoreEvent = {
    id: result.event?.id ?? randomUUID(),
    entityType,
    entityId,
    actorId: actor.actorId,
    actorRole: actor.actorRole,
    orgId: actor.orgId,
    from: current,
    to: result.state ?? to,
    at: result.event?.at ?? nowIso(),
    payload,
  };
  db.events.push(event);
  return event;
}

// ---------------------------------------------------------------------------
// Operação B2B: slug/hash do lote, máscara de IMEI e estado preguiçoso
// (singletons antigos de dev podem não ter as novas coleções).
// ---------------------------------------------------------------------------
function ensureBatchOpsState(): void {
  db.batchCertificates ??= new Map<string, BatchCertificate>();
  db.transactions ??= [];
  db.importBatches ??= [];
  db.apiKeys ??= new Map<string, ApiKeyRecord>();
  db.idempotency ??= new Map<string, IdempotencyRecord>();
}

function slugify(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}

/** Slug público do lote (backfill preguiçoso para lotes do seed/antigos). */
export function ensureLotSlug(lot: Lot): string {
  if (!lot.slug) {
    lot.slug = `${slugify(lot.name) || "lote"}-${lot.id.slice(0, 8)}`;
  }
  if (!lot.batchHash) {
    lot.batchHash = createHash("sha256").update(`${lot.id}:${lot.code}`).digest("hex");
  }
  return lot.slug;
}

export function getLotBySlug(slug: string): Lot | null {
  ensureSeed();
  for (const lot of db.lots.values()) {
    if (ensureLotSlug(lot) === slug) return lot;
  }
  return null;
}

/** Chave canônica do modelo para o ledger/índice: marca|modelo|gb. */
export function modelKeyOf(device: Pick<LotDevice, "brand" | "model" | "storageGb">): string {
  return `${device.brand}|${device.model}|${device.storageGb}`.toLowerCase();
}

/** IMEI mascarado para exibição pública (laudo/listagens): primeiros 6 e
 *  últimos 2. O IMEI completo só aparece na página do passaporte, acessada
 *  pelo código/QR (capability, noindex). */
export function maskImei(imei: string): string {
  return maskImeiDigits(imei);
}

// ---------------------------------------------------------------------------
// IMEI (geração de exemplos válidos por Luhn, só para o seed)
// ---------------------------------------------------------------------------
function luhnCheckDigit(base14: string): string {
  let sum = 0;
  for (let i = 0; i < base14.length; i++) {
    let d = Number(base14[i]);
    // Posição a partir da direita (o dígito verificador será a posição 1).
    if ((base14.length - i) % 2 === 1) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return String((10 - (sum % 10)) % 10);
}

function makeImei(base14: string): string {
  return base14 + luhnCheckDigit(base14);
}

// ---------------------------------------------------------------------------
// Seed de demonstração
// ---------------------------------------------------------------------------
export function ensureSeed(): void {
  if (db.seeded) return;
  db.seeded = true;

  const platform: Organization = {
    id: "org-platform",
    name: "Desengaveta / Aferi (plataforma)",
    type: "platform",
    email: "admin@desengaveta.dev",
    createdAt: nowIso(),
  };
  const company: Organization = {
    id: "org-company",
    name: "Frota Exemplo",
    type: "company",
    email: "company@exemplo.com.br",
    createdAt: nowIso(),
  };
  const partner: Organization = {
    id: "org-partner",
    name: "Vistoria Parceira",
    type: "partner",
    email: "parceiro@exemplo.com.br",
    createdAt: nowIso(),
  };
  const buyer: Organization = {
    id: "org-buyer",
    name: "Recondiciona+",
    type: "buyer",
    email: "comprador@exemplo.com.br",
    createdAt: nowIso(),
  };
  for (const org of [platform, company, partner, buyer]) db.orgs.set(org.id, org);

  const users: SessionUser[] = [
    {
      id: "user-admin",
      name: "Admin Plataforma",
      email: "admin@desengaveta.dev",
      orgId: platform.id,
      orgType: "platform",
      role: "admin",
    },
    {
      id: "user-company",
      name: "Empresa Exemplo",
      email: "company@exemplo.com.br",
      orgId: company.id,
      orgType: "company",
      role: "company",
    },
    {
      id: "user-partner",
      name: "Parceiro Vistoria",
      email: "parceiro@exemplo.com.br",
      orgId: partner.id,
      orgType: "partner",
      role: "partner",
    },
    {
      id: "user-buyer",
      name: "Comprador Recondiciona",
      email: "comprador@exemplo.com.br",
      orgId: buyer.id,
      orgType: "buyer",
      role: "buyer",
    },
  ];
  for (const u of users) db.users.set(u.id, u);

  // Lote demo: 3 aparelhos com modelos presentes na tabela de preços.
  const prices = loadPrices();
  const pick = (
    brand: string,
    model: string,
  ): { brand: string; model: string; storageGb: number } => {
    const found = prices.models.find((m) => m.brand === brand && m.model === model);
    if (found) return { brand, model, storageGb: found.storage_gb };
    const first = prices.models[0];
    return { brand: first.brand, model: first.model, storageGb: first.storage_gb };
  };
  const demoModels = [
    {
      ...pick("Apple", "iPhone 13"),
      imei: makeImei("49015420323751"),
      declaredGrade: "G2" as Grade,
      mdmStatus: "unlocked" as MdmStatus,
      assetTag: "AT-001",
      costCenter: "TI",
    },
    {
      ...pick("Samsung", "Galaxy A54"),
      imei: makeImei("35693803564380"),
      declaredGrade: "G3" as Grade,
      mdmStatus: "unknown" as MdmStatus,
      assetTag: "AT-002",
      costCenter: "Vendas",
    },
    {
      ...pick("Motorola", "Moto G84"),
      imei: makeImei("86740002204719"),
      declaredGrade: "G2" as Grade,
      mdmStatus: "locked" as MdmStatus,
      assetTag: "AT-003",
      costCenter: "TI",
    },
  ];
  // Rodada sintética de demonstração (is_synthetic=true): nunca mistura
  // com métricas reais; serve para a UI e para testes das duas rodadas.
  const demoRound = createPilotRound(
    {
      name: "Rodada 0 — Demonstração (sintética)",
      objective: "Demonstrar o fluxo completo com dados fictícios.",
      hypothesis: "N/A — dados sintéticos, sem hipótese de negócio.",
      owner: users[0].email,
      changeDescription:
        "Rodada sintética de demonstração (Fase 3): lote demo fictício, excluído das métricas reais.",
      isSynthetic: true,
    },
    users[0],
  );
  const lot = createLotInternal(
    company.id,
    "Lote demo — frota 2026",
    {
      actorId: users[1].id,
      actorRole: "company",
      orgId: company.id,
    },
    { pilotRoundId: demoRound.id, isSynthetic: true },
  );
  // Parceiro técnico já atribuído ao lote demo, para a fila de vistoria.
  lot.partnerOrgId = partner.id;
  for (const d of demoModels) {
    const device: LotDevice = {
      id: randomUUID(),
      lotId: lot.id,
      imei: d.imei,
      brand: d.brand,
      model: d.model,
      storageGb: d.storageGb,
      acquiredYear: 2022,
      declaredGrade: d.declaredGrade,
      mdmStatus: d.mdmStatus,
      assetTag: d.assetTag,
      costCenter: d.costCenter,
      state: "PENDING",
    };
    db.devices.set(device.id, device);
  }

  seedDemoPassport(company.id, partner.id, users[0], pick);
}

/** Foto de exemplo do seed: SVG inline rotulado como demonstração (sem
 *  depender de rede e sem fingir foto real de aparelho). */
function demoPhoto(label: string, detail: string): string {
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="480">` +
    `<rect width="640" height="480" fill="#ede9ff"/>` +
    `<rect x="220" y="60" width="200" height="360" rx="28" fill="#ffffff" stroke="#6c4cf1" stroke-width="6"/>` +
    `<text x="320" y="215" font-family="sans-serif" font-size="30" font-weight="bold" fill="#5838d6" text-anchor="middle">${label}</text>` +
    `<text x="320" y="258" font-family="sans-serif" font-size="19" fill="#4a4560" text-anchor="middle">${detail}</text>` +
    `<text x="320" y="455" font-family="sans-serif" font-size="17" fill="#4a4560" text-anchor="middle">Foto de exemplo — demonstração, dados fictícios</text>` +
    `</svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}

/**
 * Aparelho demo sintético com passaporte de EXEMPLO: permite demonstrar a
 * página pública sem fingir consulta real. Todas as consultas/fotos são
 * marcadas synthetic e a exibição pública carrega o selo de demonstração.
 */
function seedDemoPassport(
  companyOrgId: string,
  partnerOrgId: string,
  admin: SessionUser,
  pick: (brand: string, model: string) => { brand: string; model: string; storageGb: number },
): void {
  const model = pick("Apple", "iPhone 13");
  const imei = makeImei("35309505171665");
  const imei2 = makeImei("35309505171666");
  const lot = createLotInternal(
    companyOrgId,
    "Lote demo — passaporte de exemplo (sintético)",
    { actorId: admin.id, actorRole: "platform", orgId: admin.orgId },
    { isSynthetic: true },
  );
  lot.partnerOrgId = partnerOrgId;
  lot.state = "IN_INSPECTION";
  const checkedAt = nowIso();
  const device: LotDevice = {
    id: randomUUID(),
    lotId: lot.id,
    imei,
    imei2,
    brand: model.brand,
    model: model.model,
    storageGb: model.storageGb,
    acquiredYear: 2022,
    declaredGrade: "G2",
    mdmStatus: "unlocked",
    imeiValid: true,
    invoiceNumber: "EXEMPLO-0001 (fictícia)",
    invoiceAbsentDeclared: false,
    state: "INSPECTED",
    inspectedGrade: "G2",
    provenanceChecks: (["anatel", "celular-seguro"] as OfficialCheckSource[]).flatMap(
      (source) =>
        [imei, imei2].map((target) => ({
          id: randomUUID(),
          imei: target,
          source,
          status: "sem-restricao" as RecordableCheckStatus,
          checkedAt,
          checkedBy: "seed-demonstracao",
          checkedByLabel: "Demonstração (dados fictícios)",
          note: "Registro sintético de exemplo — não é uma consulta real.",
          synthetic: true,
        })),
    ),
    repairs: [
      {
        id: randomUUID(),
        description: "Troca de bateria por peça original (exemplo fictício)",
        performedAt: checkedAt,
        performedByLabel: "Demonstração (dados fictícios)",
        originalPart: true,
      },
    ],
  };
  db.devices.set(device.id, device);
  const inspection: Inspection = {
    id: randomUUID(),
    deviceId: device.id,
    lotId: lot.id,
    grade: "G2",
    finalized: true,
    createdAt: checkedAt,
    finalizedAt: checkedAt,
    answers: answersForGrade("G2"),
    gradesByArea: {
      screen: "G2",
      body: "G2",
      edges: "G2",
      cameras: "G2",
      battery: "G2",
      functions: "G2",
      accessories: "G2",
    },
    tests: {
      touch: true,
      wifi: true,
      bluetooth: true,
      speaker: true,
      mic: true,
      charging: true,
      buttons: true,
      fingerprint: true,
      cameras: true,
    },
    photos: [
      demoPhoto("Frente", "tela ligada, sem trincas"),
      demoPhoto("Verso", "carcaça com marcas leves"),
      demoPhoto("Bordas", "detalhe dos cantos"),
      demoPhoto("Tela ligada", "brilho e toque testados"),
    ],
    imeiRead: imei,
    locks: { icloud: false, google: false, mdm: false },
    replacedParts: true,
    replacedPartsDetail: "Bateria trocada por peça original (exemplo fictício).",
    liquidDamage: false,
    wiped: true,
    batteryHealthPct: 89,
    batteryCycles: 412,
    imeiPhotoUrl: demoPhoto("*#06#", `IMEI ${maskImeiDigits(imei)}`),
    originalParts: true,
    wipeMethod: "nist-800-88-purge",
    notes: "Laudo de demonstração com dados fictícios — não é um aparelho real.",
    inspectorName: "Demonstração (dados fictícios)",
  };
  inspection.reportHash = createHash("sha256")
    .update(JSON.stringify({ deviceId: device.id, grade: "G2", demo: true, at: checkedAt }))
    .digest("hex");
  db.inspections.set(device.id, inspection);
  appendEvent(
    "device",
    device.id,
    { actorId: admin.id, actorRole: "platform", orgId: admin.orgId },
    null,
    "INSPECTED",
    { action: "seed_demo_passport", synthetic: true },
  );
  const demoTerms = loadWarrantyTerms();
  device.warrantyAcceptances = [
    {
      id: randomUUID(),
      termsVersion: demoTerms.version,
      termsHash: warrantyTermsHash(demoTerms),
      acceptedAt: checkedAt,
      acceptedByOrgId: partnerOrgId,
      acceptedByLabel: "Demonstração (dados fictícios)",
      synthetic: true,
    },
  ];
  issueDevicePassport(device.id, admin, { code: DEMO_PASSPORT_CODE, syntheticDemo: true });
}

export function resetStore(): void {
  db.orgs.clear();
  db.users.clear();
  db.leads.clear();
  db.lots.clear();
  db.devices.clear();
  db.inspections.clear();
  db.proposals.clear();
  db.prequotes.clear();
  db.settlements.clear();
  db.certificates.clear();
  db.rounds.clear();
  db.bids = [];
  db.events = [];
  db.batchCertificates = new Map();
  db.transactions = [];
  db.importBatches = [];
  db.apiKeys = new Map();
  db.idempotency = new Map();
  db.lotCounter = 0;
  db.seeded = false;
  ensureSeed();
}

// ---------------------------------------------------------------------------
// Usuários / organizações
// ---------------------------------------------------------------------------
export function findUserByEmail(email: string): SessionUser | null {
  ensureSeed();
  const lower = email.trim().toLowerCase();
  for (const u of db.users.values()) {
    if (u.email.toLowerCase() === lower) return u;
  }
  return null;
}

export function findUserById(id: string): SessionUser | null {
  ensureSeed();
  return db.users.get(id) ?? null;
}

export function listOrgs(): Organization[] {
  ensureSeed();
  return [...db.orgs.values()];
}

export function createOrg(name: string, type: OrgType, email: string): Organization {
  ensureSeed();
  const org: Organization = {
    id: randomUUID(),
    name,
    type,
    email,
    createdAt: nowIso(),
  };
  db.orgs.set(org.id, org);
  return org;
}

export function inviteUser(
  orgId: string,
  name: string,
  email: string,
  role: Role,
): SessionUser | null {
  ensureSeed();
  const org = db.orgs.get(orgId);
  if (!org) return null;
  const user: SessionUser = {
    id: randomUUID(),
    name,
    email,
    orgId,
    orgType: org.type,
    role,
  };
  db.users.set(user.id, user);
  return user;
}

// ---------------------------------------------------------------------------
// Leads (LGPD: consentimento registrado; exclusão a pedido do titular)
// ---------------------------------------------------------------------------
export function createLead(input: Omit<Lead, "id" | "createdAt">): Lead {
  ensureSeed();
  const lead: Lead = { ...input, id: randomUUID(), createdAt: nowIso() };
  db.leads.set(lead.id, lead);
  return lead;
}

export function listLeads(): Lead[] {
  ensureSeed();
  return [...db.leads.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function deleteLead(id: string): boolean {
  ensureSeed();
  return db.leads.delete(id);
}

/** Remove leads mais antigos que o prazo de retenção. Retorna quantos. */
export function purgeOldLeads(retentionDays: number): number {
  ensureSeed();
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  let removed = 0;
  for (const [id, lead] of db.leads) {
    if (new Date(lead.createdAt).getTime() < cutoff) {
      db.leads.delete(id);
      removed += 1;
    }
  }
  return removed;
}

// ---------------------------------------------------------------------------
// Rodadas do piloto (Fase 3.3)
// ---------------------------------------------------------------------------
function currentSnapshot(): LotVersionSnapshot & { pricingConfig: PricingConfig } {
  const meta = getActivePriceVersion(loadPriceTableRegistry());
  return {
    specVersion: SPEC_VERSION,
    pricingConfigVersion: loadPricingConfig().version,
    priceTableVersion: meta?.version ?? "desconhecida",
    priceTableVerified: deriveVerified(meta),
    pricingConfig: JSON.parse(JSON.stringify(loadPricingConfig())) as PricingConfig,
  };
}

/**
 * Cria uma rodada copiando a configuração vigente como base.
 * Exige descrição da mudança (o "porquê" da rodada) — sem ela, nada é
 * criado. Somente admin (plataforma) cria rodadas.
 */
export function createPilotRound(
  input: {
    name: string;
    objective: string;
    hypothesis: string;
    owner: string;
    changeDescription: string;
    periodStart?: string;
    periodEnd?: string;
    basedOnRoundId?: string;
    isSynthetic?: boolean;
  },
  user: SessionUser,
): PilotRound {
  ensureSeed();
  if (user.role !== "admin") throw new Error("Somente o admin cria rodadas do piloto.");
  if (!input.name.trim()) throw new Error("A rodada precisa de um nome.");
  if (!input.changeDescription.trim()) {
    throw new Error("Descreva a mudança desta rodada (o que muda e por quê) antes de criá-la.");
  }
  if (input.basedOnRoundId && !db.rounds.has(input.basedOnRoundId)) {
    throw new Error("Rodada base (basedOnRoundId) não encontrada.");
  }
  const rounds = [...db.rounds.values()].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const round: PilotRound = {
    id: randomUUID(),
    name: input.name.trim(),
    objective: input.objective ?? "",
    hypothesis: input.hypothesis ?? "",
    owner: input.owner ?? user.email,
    periodStart: input.periodStart,
    periodEnd: input.periodEnd,
    status: "ACTIVE",
    changeDescription: input.changeDescription.trim(),
    basedOnRoundId: input.basedOnRoundId ?? rounds[0]?.id ?? null,
    snapshot: currentSnapshot(),
    isSynthetic: input.isSynthetic ?? false,
    createdAt: nowIso(),
    createdBy: user.email,
  };
  db.rounds.set(round.id, round);
  appendEvent("pilot_round", round.id, actorOf(user), null, "ACTIVE", {
    action: "round_created",
    name: round.name,
    changeDescription: round.changeDescription,
    pricingConfigVersion: round.snapshot.pricingConfigVersion,
    priceTableVersion: round.snapshot.priceTableVersion,
    isSynthetic: round.isSynthetic,
  });
  return round;
}

export function listPilotRounds(): PilotRound[] {
  ensureSeed();
  return [...db.rounds.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
}

export function getPilotRound(id: string): PilotRound | null {
  ensureSeed();
  return db.rounds.get(id) ?? null;
}

/** Todos os aparelhos (uso administrativo: cobertura de preços). */
export function listAllDevices(): LotDevice[] {
  ensureSeed();
  return [...db.devices.values()];
}

/**
 * Vincula um lote a uma rodada. Só é permitido ANTES do envio do lote:
 * o snapshot do lote passa a ser o da rodada (cópia). Depois do envio o
 * lote está congelado e esta função recusa — imutabilidade preservada.
 */
export function assignLotToRound(lotId: string, roundId: string, user: SessionUser): Lot {
  ensureSeed();
  const lot = db.lots.get(lotId);
  const round = db.rounds.get(roundId);
  if (!lot) throw new Error("Lote não encontrado.");
  if (!round) throw new Error("Rodada não encontrada.");
  if (lot.frozenVersions) {
    throw new Error(
      "Lote já enviado e congelado nas versões originais — não pode trocar de rodada.",
    );
  }
  const { pricingConfig: _cfg, ...snapshot } = round.snapshot;
  lot.pilotRoundId = roundId;
  lot.snapshot = { ...snapshot };
  appendEvent("lot", lotId, actorOf(user), lot.state, lot.state, {
    action: "assign_round",
    pilotRoundId: roundId,
    pricingConfigVersion: snapshot.pricingConfigVersion,
    priceTableVersion: snapshot.priceTableVersion,
  });
  return lot;
}

// ---------------------------------------------------------------------------
// Lotes
// ---------------------------------------------------------------------------
function createLotInternal(
  orgId: string,
  name: string,
  actor: Actor,
  opts: { pilotRoundId?: string; isSynthetic?: boolean } = {},
): Lot {
  db.lotCounter += 1;
  const round = opts.pilotRoundId ? db.rounds.get(opts.pilotRoundId) : undefined;
  const snapSource = round?.snapshot ?? currentSnapshot();
  const { pricingConfig: _cfg, ...snapshot } = snapSource;
  const lot: Lot = {
    id: randomUUID(),
    code: `LOTE-2026-${String(db.lotCounter).padStart(3, "0")}`,
    name,
    orgId,
    state: "DRAFT",
    pilotRoundId: round?.id,
    isSynthetic: opts.isSynthetic ?? round?.isSynthetic ?? false,
    snapshot: { ...snapshot },
    createdAt: nowIso(),
  };
  ensureLotSlug(lot);
  db.lots.set(lot.id, lot);
  appendEvent("lot", lot.id, actor, null, "DRAFT", {
    name,
    pilotRoundId: lot.pilotRoundId ?? null,
    isSynthetic: lot.isSynthetic,
    pricingConfigVersion: snapshot.pricingConfigVersion,
    priceTableVersion: snapshot.priceTableVersion,
    specVersion: snapshot.specVersion,
  });
  return lot;
}

export function createLot(
  orgId: string,
  name: string,
  user: SessionUser,
  opts: { pilotRoundId?: string; isSynthetic?: boolean } = {},
): Lot {
  ensureSeed();
  return createLotInternal(orgId, name, actorOf(user), opts);
}

export function getLot(id: string): Lot | null {
  ensureSeed();
  return db.lots.get(id) ?? null;
}

export function getDevicesOfLot(lotId: string): LotDevice[] {
  ensureSeed();
  return [...db.devices.values()].filter((d) => d.lotId === lotId);
}

/** Acesso multi-tenant: platform vê tudo; company vê os seus; partner vê
 *  os lotes atribuídos; buyer vê lotes disponíveis (proposta final em diante). */
export function canAccessLot(user: SessionUser, lot: Lot): boolean {
  if (user.role === "admin") return true;
  if (user.role === "company") return lot.orgId === user.orgId;
  if (user.role === "partner") return lot.partnerOrgId === user.orgId;
  if (user.role === "buyer") {
    return ["FINAL_PROPOSAL", "ACCEPTED", "PARTIALLY_ACCEPTED"].includes(lot.state);
  }
  return false;
}

export function listLotsForUser(user: SessionUser): Lot[] {
  ensureSeed();
  return [...db.lots.values()]
    .filter((lot) => canAccessLot(user, lot))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listAvailableLotsForBuyer(): Lot[] {
  ensureSeed();
  return [...db.lots.values()]
    .filter((lot) => ["FINAL_PROPOSAL", "ACCEPTED", "PARTIALLY_ACCEPTED"].includes(lot.state))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function listEvents(entityId?: string): StoreEvent[] {
  ensureSeed();
  const events = entityId ? db.events.filter((e) => e.entityId === entityId) : db.events;
  return [...events].sort((a, b) => a.at.localeCompare(b.at));
}

// ---------------------------------------------------------------------------
// Importação de aparelhos
// ---------------------------------------------------------------------------
export interface ImportRow {
  imei: string;
  brand: string;
  model: string;
  storageGb: number;
  acquiredYear?: number;
  declaredGrade?: Grade;
  accessories?: string;
  mdmStatus: MdmStatus;
  assetTag?: string;
  costCenter?: string;
  imeiValid?: boolean;
  observation?: string;
}

export function importDevices(
  lotId: string,
  rows: ImportRow[],
  user: SessionUser,
): { imported: number; deviceIds: string[] } {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  const actor = actorOf(user);
  const deviceIds: string[] = [];
  for (const row of rows) {
    const device: LotDevice = {
      id: randomUUID(),
      lotId,
      ...row,
      state: "PENDING",
    };
    db.devices.set(device.id, device);
    deviceIds.push(device.id);
  }
  appendEvent("lot", lotId, actor, lot.state, lot.state, {
    action: "import",
    count: rows.length,
  });
  return { imported: rows.length, deviceIds };
}

export function submitLot(lotId: string, user: SessionUser): Lot {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  if (getDevicesOfLot(lotId).length === 0) {
    throw new Error("O lote precisa de ao menos um aparelho para ser enviado.");
  }
  // Congela as versões (spec, pricing config, tabela de preços, rodada):
  // a partir daqui nada muda — rodadas diferentes são comparáveis.
  if (!lot.frozenVersions) {
    const base = lot.snapshot ?? currentSnapshot();
    const { pricingConfig: _cfg, ...snapshot } = base as LotVersionSnapshot & {
      pricingConfig?: PricingConfig;
    };
    lot.frozenVersions = Object.freeze({
      ...snapshot,
      pilotRoundId: lot.pilotRoundId ?? null,
      frozenAt: nowIso(),
    });
  }
  applyTransition("lot", lotId, lot.state, "SUBMITTED", actorOf(user), {
    frozenVersions: lot.frozenVersions,
  });
  lot.state = "SUBMITTED";
  return lot;
}

// ---------------------------------------------------------------------------
// Pré-avaliação (motor de cotação)
// ---------------------------------------------------------------------------
const GRADE_ANSWER: Record<Grade, string> = {
  G1: "excellent",
  G2: "good",
  G3: "fair",
  G4: "poor",
  G5: "broken",
};

function answersForGrade(grade?: Grade): Record<string, string> {
  const value = GRADE_ANSWER[grade ?? "G3"];
  return {
    screen: value,
    body: value,
    edges: value,
    cameras: value,
    battery: value,
    functions: value,
    locks: "none",
    accessories: "device_only",
    liquid: "never",
    replacedParts: "no",
  };
}

export function runQuoteForDevice(
  device: LotDevice,
  answers: Record<string, string>,
  declaredGrade?: Grade,
  prices?: PricesData,
  config?: PricingConfig,
): EngineQuote {
  const priceTable = prices ?? loadPrices();
  const pricingConfig = config ?? loadPricingConfig();
  const input = {
    brand: device.brand,
    model: device.model,
    storageGb: device.storageGb,
    acquiredYear: device.acquiredYear,
    answers,
    declaredGrade,
  };
  const result = quote(
    input as never,
    priceTable as never,
    pricingConfig as never,
  ) as unknown as EngineQuote;
  return { ...result, verified: isPricesVerified() };
}

export interface PrequoteResult {
  items: { deviceId: string; label: string; quote: EngineQuote | null; alert?: string }[];
  totalMin: number;
  totalExpected: number;
  totalMax: number;
  alerts: { deviceId: string; message: string }[];
}

export function computePrequote(lotId: string, user: SessionUser): PrequoteResult {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  const prices = loadPrices();
  const config = loadPricingConfig();
  const devices = getDevicesOfLot(lotId);
  const items: PrequoteResult["items"] = [];
  const alerts: PrequoteResult["alerts"] = [];
  let totalMin = 0;
  let totalExpected = 0;
  let totalMax = 0;

  for (const device of devices) {
    const label = `${device.brand} ${device.model} ${device.storageGb}GB`;
    if (device.mdmStatus === "locked") {
      alerts.push({
        deviceId: device.id,
        message: "Aparelho com gestão corporativa (MDM) ativa — liberar antes da coleta.",
      });
    }
    if (!findModel(prices, device.brand, device.model, device.storageGb)) {
      alerts.push({
        deviceId: device.id,
        message: `Modelo "${label}" fora da tabela de preços — sem pré-avaliação.`,
      });
      items.push({ deviceId: device.id, label, quote: null, alert: "no-price" });
      continue;
    }
    try {
      // Operação B2B (M2): sem grade declarada, a pré-cotação é a faixa
      // [piso G3, teto G1] — mínimo prudente mapeando tudo como G3 e
      // máximo como G1 (grade derivada das respostas, nunca presumida).
      let q: EngineQuote;
      if (device.declaredGrade) {
        q = runQuoteForDevice(
          device,
          answersForGrade(device.declaredGrade),
          device.declaredGrade,
          prices,
          config,
        );
      } else {
        const q3 = runQuoteForDevice(device, answersForGrade("G3"), "G3", prices, config);
        const q1 = runQuoteForDevice(device, answersForGrade("G1"), "G1", prices, config);
        q = {
          ...q3,
          min: Math.min(q3.expected, q1.expected),
          expected: q3.expected,
          max: Math.max(q3.expected, q1.expected),
          assumptions: [
            ...q3.assumptions,
            "Sem grade declarada: faixa entre o piso G3 e o teto G1 até a vistoria.",
          ],
        };
      }
      device.prequote = q;
      totalMin += q.min;
      totalExpected += q.expected;
      totalMax += q.max;
      items.push({ deviceId: device.id, label, quote: q });
    } catch (e) {
      alerts.push({
        deviceId: device.id,
        message: `Não foi possível cotar: ${e instanceof Error ? e.message : "erro no motor"}.`,
      });
      items.push({ deviceId: device.id, label, quote: null, alert: "quote-error" });
    }
  }

  appendEvent("lot", lotId, actorOf(user), lot.state, lot.state, {
    action: "prequote",
    totalExpected,
    alerts: alerts.length,
    specVersion: lot.frozenVersions?.specVersion ?? lot.snapshot?.specVersion,
    pricingConfigVersion:
      lot.frozenVersions?.pricingConfigVersion ?? lot.snapshot?.pricingConfigVersion,
    priceTableVersion: lot.frozenVersions?.priceTableVersion ?? lot.snapshot?.priceTableVersion,
    pilotRoundId: lot.pilotRoundId ?? null,
  });
  const result: PrequoteResult = { items, totalMin, totalExpected, totalMax, alerts };
  db.prequotes.set(lotId, result);
  return result;
}

export function getPrequote(lotId: string): PrequoteResult | null {
  ensureSeed();
  return db.prequotes.get(lotId) ?? null;
}

export function markPrequoted(lotId: string, user: SessionUser): Lot {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  // A pré-avaliação é gerada pela plataforma (cálculo determinístico do
  // motor), mesmo quando a empresa dispara a geração pela UI: o evento
  // registra o ator como plataforma, conforme a máquina de estados.
  const platformActor: Actor = {
    actorId: user.id,
    actorRole: "platform",
    orgId: user.orgId,
  };
  applyTransition("lot", lotId, lot.state, "PREQUOTED", platformActor, {});
  lot.state = "PREQUOTED";
  return lot;
}

export function decidePrequote(lotId: string, user: SessionUser, accept: boolean): Lot {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  if (accept) {
    applyTransition("lot", lotId, lot.state, "PREQUOTE_ACCEPTED", actorOf(user), {});
    lot.state = "PREQUOTE_ACCEPTED";
  } else {
    // Recusa: o lote volta a DRAFT (transição PREQUOTED -> DRAFT) para
    // ajustes; o evento registra o motivo da recusa.
    applyTransition("lot", lotId, lot.state, "DRAFT", actorOf(user), {
      action: "prequote_rejected",
    });
    lot.state = "DRAFT";
  }
  return lot;
}

// ---------------------------------------------------------------------------
// Coleta e recebimento
// ---------------------------------------------------------------------------
export function scheduleCollection(
  lotId: string,
  user: SessionUser,
  input: { scheduledAt?: string; seal?: string; volume?: string },
): Lot {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  lot.collection = { ...lot.collection, ...input };
  applyTransition("lot", lotId, lot.state, "COLLECTION_SCHEDULED", actorOf(user), input);
  lot.state = "COLLECTION_SCHEDULED";
  return lot;
}

export function assignPartner(lotId: string, user: SessionUser, partnerOrgId: string): Lot {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  const partner = db.orgs.get(partnerOrgId);
  if (!partner || partner.type !== "partner") {
    throw new Error("Organização parceira inválida.");
  }
  lot.partnerOrgId = partnerOrgId;
  appendEvent("lot", lotId, actorOf(user), lot.state, lot.state, {
    action: "assign_partner",
    partnerOrgId,
  });
  return lot;
}

export interface ReceiveItem {
  deviceId: string;
  imeiRead: string;
}

export function receiveDevices(
  lotId: string,
  user: SessionUser,
  items: ReceiveItem[],
): { received: number; mismatches: string[] } {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  const mismatches: string[] = [];
  let received = 0;
  const actor = actorOf(user);
  for (const item of items) {
    const device = db.devices.get(item.deviceId);
    if (!device || device.lotId !== lotId) continue;
    device.imeiRead = item.imeiRead;
    if (item.imeiRead.trim() !== device.imei) {
      device.imeiMismatch = true;
      mismatches.push(device.id);
      appendEvent("device", device.id, actor, device.state, device.state, {
        action: "imei_mismatch",
        imeiDeclared: device.imei,
        imeiRead: item.imeiRead,
      });
      continue;
    }
    if (device.state === "PENDING") {
      applyTransition("device", device.id, device.state, "RECEIVED", actor, {
        imeiRead: item.imeiRead,
      });
      device.state = "RECEIVED";
    }
    received += 1;
  }
  if (received > 0 && lot.state !== "RECEIVED") {
    try {
      applyTransition("lot", lotId, lot.state, "RECEIVED", actor, { received });
      lot.state = "RECEIVED";
    } catch {
      // Se a máquina não permitir a transição neste estado, registra só o evento.
      appendEvent("lot", lotId, actor, lot.state, lot.state, {
        action: "receive",
        received,
      });
    }
  }
  return { received, mismatches };
}

// ---------------------------------------------------------------------------
// Vistoria
// ---------------------------------------------------------------------------
export function listInspectionQueue(user: SessionUser): LotDevice[] {
  ensureSeed();
  const lots = listLotsForUser(user);
  const lotIds = new Set(lots.map((l) => l.id));
  return [...db.devices.values()]
    .filter(
      (d) => lotIds.has(d.lotId) && ["RECEIVED", "IN_INSPECTION", "INSPECTED"].includes(d.state),
    )
    .sort((a, b) => a.brand.localeCompare(b.brand));
}

export function getInspection(deviceId: string): Inspection | null {
  ensureSeed();
  return db.inspections.get(deviceId) ?? null;
}

function gradeFromAreaGrades(grades: Record<string, Grade>): Grade {
  const order: Grade[] = ["G1", "G2", "G3", "G4", "G5"];
  let worst: Grade = "G1";
  for (const g of Object.values(grades)) {
    if (order.indexOf(g) > order.indexOf(worst)) worst = g;
  }
  return worst;
}

function batteryAnswerFromPct(pct: number): string {
  // Limiares da Spec (@desengaveta/spec, área battery).
  if (pct >= 90) return "excellent";
  if (pct >= 80) return "good";
  if (pct >= 70) return "fair";
  if (pct >= 50) return "poor";
  return "broken";
}

function answersFromInspection(input: InspectionInput): Record<string, string> {
  const areaAnswer = (grade?: Grade): string => GRADE_ANSWER[grade ?? "G3"];
  return {
    screen: areaAnswer(input.gradesByArea.screen),
    body: areaAnswer(input.gradesByArea.body),
    edges: areaAnswer(input.gradesByArea.edges),
    cameras: areaAnswer(input.gradesByArea.cameras),
    battery:
      input.batteryHealthPct !== undefined
        ? batteryAnswerFromPct(input.batteryHealthPct)
        : areaAnswer(input.gradesByArea.battery),
    functions: input.tests.touch && input.tests.wifi ? "all_ok" : "fault",
    locks: input.locks.icloud || input.locks.google || input.locks.mdm ? "locked" : "none",
    accessories: "device_only",
    liquid: input.liquidDamage ? "damage" : "never",
    replacedParts: input.replacedParts ? "yes" : "no",
  };
}

export function saveInspection(
  deviceId: string,
  input: InspectionInput,
  user: SessionUser,
  finalize: boolean,
): Inspection {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  const existing = db.inspections.get(deviceId);
  if (existing?.finalized) {
    throw new Error("Laudo finalizado é imutável.");
  }
  const actor = actorOf(user);
  const answers = answersFromInspection(input);
  let grade: Grade;
  try {
    grade = gradeFromAnswers(answers as never) as Grade;
  } catch {
    grade = gradeFromAreaGrades(input.gradesByArea);
  }
  const inspection: Inspection = {
    id: existing?.id ?? randomUUID(),
    deviceId,
    lotId: device.lotId,
    grade,
    finalized: finalize,
    createdAt: existing?.createdAt ?? nowIso(),
    finalizedAt: finalize ? nowIso() : existing?.finalizedAt,
    answers,
    ...input,
  };
  if (finalize) {
    inspection.reportHash = createHash("sha256")
      .update(
        JSON.stringify({
          deviceId,
          grade,
          answers,
          batteryHealthPct: input.batteryHealthPct ?? null,
          batteryCycles: input.batteryCycles ?? null,
          imeiPhotoUrl: input.imeiPhotoUrl ?? null,
          originalParts: input.originalParts ?? !input.replacedParts,
          wipeMethod: input.wipeMethod ?? null,
          at: inspection.finalizedAt,
        }),
      )
      .digest("hex");
  }
  db.inspections.set(deviceId, inspection);

  if (device.state === "RECEIVED") {
    applyTransition("device", deviceId, device.state, "IN_INSPECTION", actor, {});
    device.state = "IN_INSPECTION";
  }
  if (finalize) {
    applyTransition("device", deviceId, device.state, "INSPECTED", actor, {
      grade,
      reportHash: inspection.reportHash,
    });
    device.state = "INSPECTED";
    device.inspectedGrade = grade;
    const lot = db.lots.get(device.lotId);
    if (lot && lot.state === "RECEIVED") {
      try {
        applyTransition("lot", lot.id, lot.state, "IN_INSPECTION", actor, {});
        lot.state = "IN_INSPECTION";
      } catch {
        /* segue no estado atual */
      }
    }
  }
  return inspection;
}

// ---------------------------------------------------------------------------
// Proposta final e preço travado
// ---------------------------------------------------------------------------
function localDiff(
  declared: Record<string, string>,
  inspected: Record<string, string>,
): { criterion: string; declared: string; inspected: string }[] {
  const out: { criterion: string; declared: string; inspected: string }[] = [];
  const keys = new Set([...Object.keys(declared), ...Object.keys(inspected)]);
  for (const key of keys) {
    const d = declared[key] ?? "—";
    const i = inspected[key] ?? "—";
    if (d !== i) out.push({ criterion: key, declared: d, inspected: i });
  }
  return out;
}

export function generateFinalProposal(lotId: string, user: SessionUser): Proposal {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  const prices = loadPrices();
  const config = loadPricingConfig();
  const devices = getDevicesOfLot(lotId);
  const items: ProposalItem[] = [];

  for (const device of devices) {
    const inspection = db.inspections.get(device.id);
    const label = `${device.brand} ${device.model} ${device.storageGb}GB`;
    const preAccepted = device.prequote?.expected;
    if (!inspection || preAccepted === undefined) {
      items.push({
        deviceId: device.id,
        label,
        declaredGrade: device.declaredGrade,
        inspectedGrade: inspection?.grade,
        preAccepted,
        finalPrice: preAccepted ?? 0,
        locked: false,
        reason: "Sem laudo finalizado ou sem pré-avaliação — aguardando vistoria.",
        diffs: [],
      });
      continue;
    }
    const inspectedQuote = runQuoteForDevice(
      device,
      inspection.answers,
      inspection.grade,
      prices,
      config,
    );
    let diffs: ProposalItem["diffs"] = [];
    try {
      const declared = {
        grade: device.declaredGrade ?? "G3",
        answers: answersForGrade(device.declaredGrade),
      };
      const inspected = { grade: inspection.grade, answers: inspection.answers };
      const result = diffDeclaredVsInspected(declared as never, inspected as never) as
        | {
            diffs?: { criterion: string; declared: string; inspected: string }[];
            items?: { criterion: string; declared: string; inspected: string }[];
          }
        | { criterion: string; declared: string; inspected: string }[];
      if (Array.isArray(result)) diffs = result;
      else diffs = result.diffs ?? result.items ?? [];
    } catch {
      diffs = localDiff(answersForGrade(device.declaredGrade), inspection.answers);
    }
    const lock = applyPriceLock(
      preAccepted as never,
      inspectedQuote as never,
      (device.declaredGrade ?? "G3") as never,
      inspection.grade as never,
      config as never,
    ) as { finalPrice: number; locked: boolean; reason: string };
    device.finalPrice = lock.finalPrice;
    device.state = lock.locked ? "PRICE_LOCKED" : "PRICE_ADJUSTED";
    items.push({
      deviceId: device.id,
      label,
      declaredGrade: device.declaredGrade,
      inspectedGrade: inspection.grade,
      preAccepted,
      finalPrice: lock.finalPrice,
      locked: lock.locked,
      reason: lock.reason,
      diffs,
    });
  }

  const proposal: Proposal = {
    id: randomUUID(),
    lotId,
    items,
    createdAt: nowIso(),
  };
  db.proposals.set(lotId, proposal);
  try {
    applyTransition("lot", lotId, lot.state, "FINAL_PROPOSAL", actorOf(user), {
      items: items.length,
    });
    lot.state = "FINAL_PROPOSAL";
  } catch {
    appendEvent("lot", lotId, actorOf(user), lot.state, lot.state, {
      action: "final_proposal",
      items: items.length,
    });
  }
  return proposal;
}

export function getProposal(lotId: string): Proposal | null {
  ensureSeed();
  return db.proposals.get(lotId) ?? null;
}

export function decideProposal(
  lotId: string,
  user: SessionUser,
  input: { deviceId?: string; accept: boolean },
): Proposal {
  ensureSeed();
  const lot = db.lots.get(lotId);
  const proposal = db.proposals.get(lotId);
  if (!lot || !proposal) throw new Error("Proposta não encontrada.");
  const actor = actorOf(user);
  const targets = input.deviceId
    ? proposal.items.filter((i) => i.deviceId === input.deviceId)
    : proposal.items;
  for (const item of targets) {
    item.decision = input.accept ? "accepted" : "rejected";
    const device = db.devices.get(item.deviceId);
    if (!device) continue;
    const to: DeviceState = input.accept ? "ACCEPTED" : "RETURN_REQUESTED";
    try {
      applyTransition("device", device.id, device.state, to, actor, {
        finalPrice: item.finalPrice,
      });
    } catch {
      appendEvent("device", device.id, actor, device.state, device.state, {
        action: "decide",
        accept: input.accept,
      });
    }
    device.state = to;
    device.decision = item.decision;
  }
  const decided = proposal.items.filter((i) => i.decision);
  const accepted = decided.filter((i) => i.decision === "accepted").length;
  const next: LotState =
    decided.length === proposal.items.length
      ? accepted === proposal.items.length
        ? "ACCEPTED"
        : accepted === 0
          ? "REJECTED"
          : "PARTIALLY_ACCEPTED"
      : lot.state;
  if (next !== lot.state) {
    try {
      applyTransition("lot", lotId, lot.state, next, actor, { accepted });
      lot.state = next;
    } catch {
      /* mantém o estado */
    }
  }
  return proposal;
}

// ---------------------------------------------------------------------------
// Acerto, certificado e destinação
// ---------------------------------------------------------------------------
export function settleLot(
  lotId: string,
  user: SessionUser,
  input: { paymentRef?: string; paidAt?: string },
): Settlement {
  ensureSeed();
  const lot = db.lots.get(lotId);
  const proposal = db.proposals.get(lotId);
  if (!lot || !proposal) throw new Error("Proposta não encontrada.");
  const config = loadPricingConfig();
  const acceptedItems = proposal.items.filter((i) => i.decision === "accepted");
  const finalTotal = acceptedItems.reduce((s, i) => s + i.finalPrice, 0);
  const estimatedTotal = proposal.items.reduce((s, i) => s + (i.preAccepted ?? 0), 0);
  const platformFee = Math.round(finalTotal * (config.platformCommissionRate ?? 0.05));
  const settlement: Settlement = {
    id: randomUUID(),
    lotId,
    estimatedTotal,
    finalTotal,
    platformFee,
    netAmount: finalTotal - platformFee,
    paymentRef: input.paymentRef,
    paidAt: input.paidAt,
    createdAt: nowIso(),
  };
  db.settlements.set(lotId, settlement);
  // Operação B2B (M4): ledger de transações por aparelho/grade — é a matéria-prima
  // do Índice Desengaveta (M1). Idempotente por settlement.
  ensureBatchOpsState();
  if (!db.transactions.some((t) => t.settlementId === settlement.id)) {
    for (const item of acceptedItems) {
      const device = db.devices.get(item.deviceId);
      if (!device) continue;
      db.transactions.push({
        id: randomUUID(),
        settlementId: settlement.id,
        lotId,
        deviceId: device.id,
        modelKey: modelKeyOf(device),
        grade: item.inspectedGrade ?? device.inspectedGrade ?? device.declaredGrade ?? "G3",
        unitPriceCents: Math.round(item.finalPrice * 100),
        soldAt: settlement.paidAt ?? settlement.createdAt,
        source: "settlement",
      });
    }
  }
  try {
    applyTransition("lot", lotId, lot.state, "SETTLED", actorOf(user), {
      finalTotal,
      netAmount: settlement.netAmount,
      paymentRef: input.paymentRef,
    });
    lot.state = "SETTLED";
  } catch {
    appendEvent("lot", lotId, actorOf(user), lot.state, lot.state, {
      action: "settle",
      finalTotal,
    });
  }
  return settlement;
}

export function getSettlement(lotId: string): Settlement | null {
  ensureSeed();
  return db.settlements.get(lotId) ?? null;
}

export function issueCertificate(
  lotId: string,
  user: SessionUser,
  type: "wipe" | "destination",
  destination?: string,
): Certificate {
  ensureSeed();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  const org = db.orgs.get(lot.orgId);
  const devices = getDevicesOfLot(lotId).filter(
    (d) => d.decision === "accepted" || d.state === "ACCEPTED",
  );
  const targetDevices = devices.length > 0 ? devices : getDevicesOfLot(lotId);
  const issuedAt = nowIso();
  const hash = createHash("sha256")
    .update(`${lotId}:${targetDevices.map((d) => d.id).join(",")}:${issuedAt}:${type}`)
    .digest("hex");
  const code = `DG-${hash.slice(0, 6).toUpperCase()}`;
  const cert: Certificate = {
    code,
    hash,
    lotId,
    lotCode: lot.code,
    companyName: org?.name ?? "—",
    deviceIds: targetDevices.map((d) => d.id),
    deviceLabels: targetDevices.map((d) => `${d.brand} ${d.model} ${d.storageGb}GB`),
    type,
    destination,
    issuedAt,
    issuedBy: user.email,
  };
  db.certificates.set(code, cert);
  const actor = actorOf(user);
  for (const device of targetDevices) {
    if (device.state === "ACCEPTED") {
      try {
        applyTransition("device", device.id, device.state, "WIPED_CERTIFIED", actor, { code });
      } catch {
        /* mantém */
      }
      device.state = "WIPED_CERTIFIED";
    }
    if (destination) {
      device.destination =
        destination === "revenda" ? "resale" : destination === "peças" ? "parts" : "recycling";
      try {
        applyTransition("device", device.id, device.state, "DESTINED", actor, { destination });
      } catch {
        /* mantém */
      }
      device.state = "DESTINED";
    }
  }
  appendEvent("lot", lotId, actor, lot.state, lot.state, {
    action: "certificate_issued",
    code,
    type,
  });
  return cert;
}

export function verifyCertificate(code: string): {
  valid: boolean;
  code?: string;
  lotCode?: string;
  deviceCount?: number;
  type?: string;
  issuedAt?: string;
} {
  ensureSeed();
  const cert = db.certificates.get(code.trim().toUpperCase());
  if (!cert) return { valid: false };
  // Verificação pública: confirma autenticidade sem expor dados pessoais.
  return {
    valid: true,
    code: cert.code,
    lotCode: cert.lotCode,
    deviceCount: cert.deviceIds.length,
    type: cert.type,
    issuedAt: cert.issuedAt,
  };
}

export function listCertificates(): Certificate[] {
  ensureSeed();
  return [...db.certificates.values()].sort((a, b) => b.issuedAt.localeCompare(a.issuedAt));
}

// ---------------------------------------------------------------------------
// Comprador: lances
// ---------------------------------------------------------------------------
export function createBid(lotId: string, user: SessionUser, amount: number, message?: string): Bid {
  ensureSeed();
  const bid: Bid = {
    id: randomUUID(),
    lotId,
    buyerOrgId: user.orgId,
    buyerEmail: user.email,
    amount,
    message,
    createdAt: nowIso(),
  };
  db.bids.push(bid);
  appendEvent("lot", lotId, actorOf(user), "", "", {
    action: "bid",
    amount,
  });
  return bid;
}

export function listBids(lotId: string): Bid[] {
  ensureSeed();
  return db.bids.filter((b) => b.lotId === lotId);
}

// ---------------------------------------------------------------------------
// Operação B2B: laudo público, certificado NIST do lote, índice e auditoria
// ---------------------------------------------------------------------------

/** Laudo público por hash do relatório (M3): busca em todas as inspeções. */
export function findInspectionByReportHash(hash: string): Inspection | null {
  ensureSeed();
  const target = hash.trim().toLowerCase();
  if (!target) return null;
  for (const inspection of db.inspections.values()) {
    if (inspection.reportHash?.toLowerCase() === target) return inspection;
  }
  return null;
}

/**
 * Certificado de Sanitização de Dados do lote (M3, NIST 800-88).
 * Regra: só emite quando TODOS os aparelhos do lote têm laudo finalizado
 * com data wipe confirmado. O hash público é o batchHash do lote.
 */
export function issueBatchCertificate(lotId: string, user: SessionUser): BatchCertificate {
  ensureSeed();
  ensureBatchOpsState();
  const lot = db.lots.get(lotId);
  if (!lot) throw new Error("Lote não encontrado.");
  const devices = getDevicesOfLot(lotId);
  if (devices.length === 0) throw new Error("O lote não tem aparelhos.");
  const pending = devices.filter((d) => {
    const insp = db.inspections.get(d.id);
    return !insp?.finalized || !insp.wiped;
  });
  if (pending.length > 0) {
    throw new Error(
      `Certificado NIST exige todos os aparelhos vistoriados e sanitizados: faltam ${pending.length} de ${devices.length}.`,
    );
  }
  const existing = [...db.batchCertificates.values()].find((c) => c.lotId === lotId);
  if (existing) return existing;
  const responsible = db.orgs.get(lot.partnerOrgId ?? "");
  const issuedAt = nowIso();
  const imeis = devices.map((d) => d.imei);
  const hash = createHash("sha256")
    .update(`${lotId}:${imeis.join(",")}:${issuedAt}:nist-800-88`)
    .digest("hex");
  ensureLotSlug(lot);
  const cert: BatchCertificate = {
    id: randomUUID(),
    lotId,
    code: `DG-NIST-${hash.slice(0, 6).toUpperCase()}`,
    batchHash: lot.batchHash!,
    hash,
    standard: "NIST 800-88",
    responsibleOrgId: lot.partnerOrgId ?? user.orgId,
    responsibleName: responsible?.name ?? user.email,
    imeis,
    deviceCount: imeis.length,
    issuedAt,
    issuedBy: user.email,
  };
  db.batchCertificates.set(cert.batchHash, cert);
  appendEvent("lot", lotId, actorOf(user), lot.state, lot.state, {
    action: "batch_certificate_issued",
    code: cert.code,
    standard: cert.standard,
    deviceCount: cert.deviceCount,
  });
  return cert;
}

export function getBatchCertificateByHash(batchHash: string): BatchCertificate | null {
  ensureSeed();
  ensureBatchOpsState();
  return db.batchCertificates.get(batchHash.trim()) ?? null;
}

export function getBatchCertificateByLot(lotId: string): BatchCertificate | null {
  ensureSeed();
  ensureBatchOpsState();
  return [...db.batchCertificates.values()].find((c) => c.lotId === lotId) ?? null;
}

/** Auditoria de ingestão (M2): uma linha por upload processado. */
export function recordImportBatch(
  record: Omit<ImportBatchRecord, "id" | "importedAt">,
): ImportBatchRecord {
  ensureSeed();
  ensureBatchOpsState();
  const full: ImportBatchRecord = { ...record, id: randomUUID(), importedAt: nowIso() };
  db.importBatches.push(full);
  return full;
}

export function listImportBatches(lotId: string): ImportBatchRecord[] {
  ensureSeed();
  ensureBatchOpsState();
  return db.importBatches.filter((b) => b.lotId === lotId);
}

export function listTransactions(): TransactionRecord[] {
  ensureSeed();
  ensureBatchOpsState();
  return [...db.transactions];
}

/**
 * Índice Desengaveta (M1/M4): mediana do preço unitário realmente pago
 * (ledger de settlements) para modelo+grade. `null` enquanto não há
 * transações — a UI mostra a referência da tabela rotulada como tal.
 */
export function getDesengavetaIndex(
  modelKey: string,
  grade: Grade,
): { medianCents: number; avgCents: number; count: number } | null {
  ensureSeed();
  ensureBatchOpsState();
  const prices = db.transactions
    .filter((t) => t.modelKey === modelKey.toLowerCase() && t.grade === grade)
    .map((t) => t.unitPriceCents)
    .sort((a, b) => a - b);
  if (prices.length === 0) return null;
  const mid = Math.floor(prices.length / 2);
  const median =
    prices.length % 2 === 1 ? prices[mid] : Math.round((prices[mid - 1] + prices[mid]) / 2);
  const avg = Math.round(prices.reduce((s, p) => s + p, 0) / prices.length);
  return { medianCents: median, avgCents: avg, count: prices.length };
}

// ---------------------------------------------------------------------------
// Métricas (painel do admin) — o ativo de dados do projeto
// ---------------------------------------------------------------------------
export interface Metrics {
  divergence: {
    totalCompared: number;
    mismatches: number;
    mismatchRate: number | null;
    avgGradeDelta: number | null;
  };
  acceptanceRate: number | null;
  avgHoursPerStage: Record<string, number | null>;
  inspectionCostPerDevice: number | null;
  totals: { lots: number; devices: number; leads: number; certificates: number };
}

const GRADE_INDEX: Record<Grade, number> = {
  G1: 1,
  G2: 2,
  G3: 3,
  G4: 4,
  G5: 5,
};

export function getMetrics(): Metrics {
  ensureSeed();
  const devices = [...db.devices.values()];
  const compared = devices.filter((d) => d.declaredGrade && d.inspectedGrade);
  const mismatches = compared.filter((d) => d.declaredGrade !== d.inspectedGrade).length;
  const avgGradeDelta =
    compared.length > 0
      ? compared.reduce(
          (s, d) =>
            s +
            Math.abs(
              GRADE_INDEX[d.inspectedGrade as Grade] - GRADE_INDEX[d.declaredGrade as Grade],
            ),
          0,
        ) / compared.length
      : null;

  const decided = devices.filter((d) => d.decision);
  const acceptanceRate =
    decided.length > 0
      ? decided.filter((d) => d.decision === "accepted").length / decided.length
      : null;

  // Tempo médio por etapa, a partir dos eventos de lote.
  const stagePairs: [string, string][] = [
    ["SUBMITTED", "PREQUOTED"],
    ["PREQUOTED", "FINAL_PROPOSAL"],
    ["FINAL_PROPOSAL", "SETTLED"],
  ];
  const avgHoursPerStage: Record<string, number | null> = {};
  for (const [from, to] of stagePairs) {
    const durations: number[] = [];
    for (const lot of db.lots.values()) {
      const events = db.events.filter((e) => e.entityId === lot.id);
      const fromEvent = events.find((e) => e.to === from);
      const toEvent = events.find((e) => e.to === to);
      if (fromEvent && toEvent) {
        durations.push(
          (new Date(toEvent.at).getTime() - new Date(fromEvent.at).getTime()) / 3_600_000,
        );
      }
    }
    avgHoursPerStage[`${from} → ${to}`] =
      durations.length > 0 ? durations.reduce((a, b) => a + b, 0) / durations.length : null;
  }

  const config = loadPricingConfig() as PricingConfig & {
    costs?: { inspection?: number };
  };
  const inspectionCostPerDevice = config.costs?.inspection ?? null;

  return {
    divergence: {
      totalCompared: compared.length,
      mismatches,
      mismatchRate: compared.length > 0 ? mismatches / compared.length : null,
      avgGradeDelta,
    },
    acceptanceRate,
    avgHoursPerStage,
    inspectionCostPerDevice,
    totals: {
      lots: db.lots.size,
      devices: devices.length,
      leads: db.leads.size,
      certificates: db.certificates.size,
    },
  };
}

// ---------------------------------------------------------------------------
// Procedência verificável: consultas oficiais registradas, reparos,
// checklist do selo, passaporte digital e DTO público sem PII.
// ---------------------------------------------------------------------------

export class SealChecklistError extends Error {
  missing: string[];
  constructor(missing: string[]) {
    super(`Checklist do selo incompleto — falta: ${missing.join("; ")}`);
    this.name = "SealChecklistError";
    this.missing = missing;
  }
}

export function getDeviceById(deviceId: string): LotDevice | null {
  ensureSeed();
  return db.devices.get(deviceId) ?? null;
}

function deviceImeis(device: LotDevice): string[] {
  return [device.imei, device.imei2].filter((i): i is string => Boolean(i));
}

function checkedByLabelOf(user: SessionUser): string {
  if (user.role === "admin") return "Desengaveta (plataforma)";
  return db.orgs.get(user.orgId)?.name ?? "Empresa parceira";
}

export function getSealChecklistForDevice(
  deviceId: string,
  opts: { allowSyntheticChecks?: boolean; now?: Date } = {},
): SealChecklist {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  const inspection = db.inspections.get(deviceId);
  const uploaded = device.photos ?? [];
  const realPhotoUrls = uploaded
    .filter((ph) => ["frente", "verso", "bordas", "tela-ligada"].includes(ph.category))
    .map((ph) => `/api/v1/photos/${ph.id}`);
  const imeiPhoto = uploaded.find((ph) => ph.category === "imei");
  const acceptance = currentWarrantyAcceptance(device, {
    allowSynthetic: opts.allowSyntheticChecks,
  });
  return evaluateSealChecklist(
    {
      imeis: deviceImeis(device),
      checks: device.provenanceChecks ?? [],
      inspection: inspection
        ? {
            finalized: inspection.finalized,
            batteryHealthPct: inspection.batteryHealthPct,
            // URL antiga continua aceita; upload da API v1 soma no checklist.
            photos: [...inspection.photos, ...realPhotoUrls],
            imeiPhotoUrl:
              inspection.imeiPhotoUrl ?? (imeiPhoto ? `/api/v1/photos/${imeiPhoto.id}` : undefined),
            locks: inspection.locks,
            wiped: inspection.wiped,
          }
        : realPhotoUrls.length > 0 || imeiPhoto
          ? {
              finalized: false,
              photos: realPhotoUrls,
              imeiPhotoUrl: imeiPhoto ? `/api/v1/photos/${imeiPhoto.id}` : undefined,
              locks: { icloud: false, google: false, mdm: false },
              wiped: false,
            }
          : null,
      invoiceNumber: device.invoiceNumber,
      invoiceAbsentDeclared: device.invoiceAbsentDeclared,
      warrantyAccepted: Boolean(acceptance),
      warrantyTermsVersion: acceptance?.termsVersion,
    },
    loadTrustPolicy(),
    opts.now ?? new Date(),
    { allowSyntheticChecks: opts.allowSyntheticChecks },
  );
}

/**
 * Registra uma consulta feita MANUALMENTE no canal oficial (Anatel Celular
 * Legal ou Celular Seguro/BNCR). O sistema não consulta base nenhuma —
 * quem consultou declara fonte, status, data/hora e evidência opcional.
 * Se o resultado for "com restrição" e houver passaporte vigente, ele é
 * revogado na hora.
 */
export function recordProvenanceCheck(
  deviceId: string,
  input: {
    imei: string;
    source: OfficialCheckSource;
    status: RecordableCheckStatus;
    checkedAt?: string;
    evidenceUrl?: string;
    evidencePhotoId?: string;
    note?: string;
    origin?: "manual" | "provider";
    providerExternalId?: string;
  },
  user: SessionUser,
): { check: ProvenanceCheck; passportRevoked: boolean } {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  const imei = normalizeImei(input.imei);
  if (!deviceImeis(device).map(normalizeImei).includes(imei)) {
    throw new Error("O IMEI consultado não é o IMEI (nem o IMEI 2) deste aparelho.");
  }
  if (!["anatel", "celular-seguro"].includes(input.source)) {
    throw new Error("Fonte inválida: use Anatel (Celular Legal) ou Celular Seguro/BNCR.");
  }
  if (!["sem-restricao", "com-restricao", "inconclusivo"].includes(input.status)) {
    throw new Error("Status inválido para registro de consulta.");
  }
  const checkedAt = input.checkedAt ? new Date(input.checkedAt) : new Date();
  if (Number.isNaN(checkedAt.getTime())) {
    throw new Error("Data/hora da consulta inválida.");
  }
  if (checkedAt.getTime() > Date.now() + 5 * 60 * 1000) {
    throw new Error("A data/hora da consulta não pode estar no futuro.");
  }
  if (input.evidenceUrl && !/^https?:\/\//i.test(input.evidenceUrl)) {
    throw new Error("A evidência (print) deve ser uma URL http(s) sem dados pessoais.");
  }
  if (
    input.evidencePhotoId &&
    !(device.photos ?? []).some(
      (ph) => ph.id === input.evidencePhotoId && ph.category === "evidencia-consulta",
    )
  ) {
    throw new Error(
      "evidencePhotoId não é uma foto de evidência deste aparelho — envie antes via POST /api/v1/devices/{id}/photos (categoria evidencia-consulta).",
    );
  }
  const check: ProvenanceCheck = {
    id: randomUUID(),
    imei,
    source: input.source,
    status: input.status,
    checkedAt: checkedAt.toISOString(),
    checkedBy: user.email,
    checkedByLabel: checkedByLabelOf(user),
    evidenceUrl: input.evidenceUrl || undefined,
    evidencePhotoId: input.evidencePhotoId || undefined,
    origin: input.origin ?? "manual",
    providerExternalId: input.providerExternalId || undefined,
    note: input.note?.trim() || undefined,
  };
  device.provenanceChecks = [...(device.provenanceChecks ?? []), check];
  appendEvent("device", device.id, actorOf(user), device.state, device.state, {
    action: "provenance_check",
    source: check.source,
    status: check.status,
    imeiMasked: maskImeiDigits(imei),
    checkedAt: check.checkedAt,
  });
  let passportRevoked = false;
  if (input.status === "com-restricao" && device.passport && !device.passport.revokedAt) {
    device.passport = {
      ...device.passport,
      revokedAt: nowIso(),
      revokeReason: `Consulta ${CHECK_SOURCE_LABEL[input.source]} registrou restrição para o IMEI ${maskImeiDigits(imei)}.`,
    };
    passportRevoked = true;
    appendEvent("device", device.id, actorOf(user), device.state, device.state, {
      action: "passport_revoked",
      code: device.passport.code,
      reason: device.passport.revokeReason,
    });
  }
  return { check, passportRevoked };
}

export function addRepair(
  deviceId: string,
  input: {
    description: string;
    performedAt?: string;
    performedByLabel?: string;
    originalPart?: boolean;
  },
  user: SessionUser,
): RepairRecord {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  if (!input.description?.trim()) throw new Error("Descreva o reparo realizado.");
  const performedAt = input.performedAt ? new Date(input.performedAt) : new Date();
  if (Number.isNaN(performedAt.getTime()) || performedAt.getTime() > Date.now() + 5 * 60 * 1000) {
    throw new Error("Data do reparo inválida ou no futuro.");
  }
  const repair: RepairRecord = {
    id: randomUUID(),
    description: input.description.trim(),
    performedAt: performedAt.toISOString(),
    performedByLabel: input.performedByLabel?.trim() || checkedByLabelOf(user),
    originalPart: input.originalPart,
  };
  device.repairs = [...(device.repairs ?? []), repair];
  appendEvent("device", device.id, actorOf(user), device.state, device.state, {
    action: "repair_added",
    description: repair.description,
  });
  return repair;
}

/** IMEI 2 (dual SIM) e nota fiscal de entrada / ausência declarada. */
export function updateDeviceProvenanceDetails(
  deviceId: string,
  input: {
    imei2?: string | null;
    invoiceNumber?: string | null;
    invoiceAbsentDeclared?: boolean;
  },
  user: SessionUser,
): LotDevice {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  if (input.imei2 !== undefined) {
    if (input.imei2 === null || input.imei2.trim() === "") {
      device.imei2 = undefined;
    } else {
      const imei2 = normalizeImei(input.imei2);
      if (!isValidImei(imei2)) {
        throw new Error("IMEI 2 inválido (15 dígitos com dígito verificador) — confira com *#06#.");
      }
      if (imei2 === normalizeImei(device.imei)) {
        throw new Error("O IMEI 2 não pode ser igual ao IMEI principal.");
      }
      device.imei2 = imei2;
    }
  }
  if (input.invoiceNumber !== undefined) {
    device.invoiceNumber = input.invoiceNumber?.trim() || undefined;
    if (device.invoiceNumber) device.invoiceAbsentDeclared = false;
  }
  if (input.invoiceAbsentDeclared !== undefined) {
    device.invoiceAbsentDeclared = input.invoiceAbsentDeclared;
    if (input.invoiceAbsentDeclared) device.invoiceNumber = undefined;
  }
  appendEvent("device", device.id, actorOf(user), device.state, device.state, {
    action: "provenance_details",
    hasImei2: Boolean(device.imei2),
    hasInvoice: Boolean(device.invoiceNumber),
    invoiceAbsentDeclared: Boolean(device.invoiceAbsentDeclared),
  });
  return device;
}

/**
 * Emite o passaporte digital do aparelho — só com o checklist do selo
 * completo; senão lança SealChecklistError listando o que falta.
 * `syntheticDemo` é exclusivo do seed de demonstração (consultas sintéticas
 * rotuladas); a API nunca o passa.
 */
export function issueDevicePassport(
  deviceId: string,
  user: SessionUser,
  opts: { code?: string; syntheticDemo?: boolean } = {},
): DevicePassport {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  const checklist = getSealChecklistForDevice(deviceId, {
    allowSyntheticChecks: opts.syntheticDemo,
  });
  if (!checklist.complete) throw new SealChecklistError(checklist.missing);
  const policy = loadTrustPolicy();
  const inspection = db.inspections.get(deviceId);
  const issuedAt = nowIso();
  let code = opts.code?.trim().toUpperCase();
  if (!code) {
    do {
      code = `DG-${randomUUID().replace(/-/g, "").slice(0, 10).toUpperCase()}`;
    } while ([...db.devices.values()].some((d) => d.passport?.code === code));
  }
  const checksSummary = deviceImeis(device).flatMap((imei) =>
    (["anatel", "celular-seguro"] as OfficialCheckSource[]).map((source) => {
      const check = latestCheck(device.provenanceChecks ?? [], imei, source, {
        allowSynthetic: opts.syntheticDemo,
      });
      return {
        imei: normalizeImei(imei),
        source,
        status: check?.status ?? "nao-consultado",
        checkedAt: check?.checkedAt ?? null,
      };
    }),
  );
  const grade = device.inspectedGrade ?? inspection?.grade ?? "G3";
  const snapshot: Record<string, unknown> = {
    code,
    deviceLabel: `${device.brand} ${device.model} ${device.storageGb}GB`,
    imeis: deviceImeis(device).map(normalizeImei),
    grade,
    batteryHealthPct: inspection?.batteryHealthPct ?? null,
    batteryCycles: inspection?.batteryCycles ?? null,
    invoiceNumber: device.invoiceNumber ?? null,
    invoiceAbsentDeclared: Boolean(device.invoiceAbsentDeclared),
    reportHash: inspection?.reportHash ?? null,
    checks: checksSummary,
    issuedAt,
    policyVersion: policy.version,
    warrantyMonths: policy.warrantyMonths,
    regretDays: policy.regretDays,
    synthetic: Boolean(opts.syntheticDemo),
  };
  const passport: DevicePassport = {
    code,
    hash: passportHash(snapshot),
    issuedAt,
    issuedBy: user.email,
    synthetic: Boolean(opts.syntheticDemo) || undefined,
    snapshot,
  };
  device.passport = passport;
  appendEvent("device", device.id, actorOf(user), device.state, device.state, {
    action: "passport_issued",
    code,
    hash: passport.hash,
    synthetic: Boolean(opts.syntheticDemo),
  });
  return passport;
}

export function passportStatusOfDevice(device: LotDevice): {
  status: "emitido" | "revogado" | "sem-passaporte";
  code?: string;
  synthetic?: boolean;
  issuedAt?: string;
} {
  if (!device.passport) return { status: "sem-passaporte" };
  return {
    status: device.passport.revokedAt ? "revogado" : "emitido",
    code: device.passport.code,
    synthetic: device.passport.synthetic,
    issuedAt: device.passport.issuedAt,
  };
}

export function getDemoPassportCode(): string | null {
  ensureSeed();
  const demo = [...db.devices.values()].find(
    (d) => d.passport?.synthetic && d.passport.code === DEMO_PASSPORT_CODE,
  );
  return demo?.passport?.code ?? null;
}

export interface PublicPassportCheck {
  imei: string;
  imeiMasked: string;
  source: OfficialCheckSource;
  sourceLabel: string;
  status: string;
  statusLabel: string;
  checkedAt: string | null;
  checkedByLabel: string | null;
  evidenceUrl?: string;
  expired: boolean;
  synthetic: boolean;
}

export interface PublicPassport {
  code: string;
  hash: string;
  issuedAt: string;
  revokedAt?: string;
  revokeReason?: string;
  synthetic: boolean;
  deviceLabel: string;
  brand: string;
  model: string;
  storageGb: number;
  /** IMEI completo: só neste DTO, acessado pelo código/QR (capability). */
  imeis: string[];
  grade: Grade;
  gradeLabel: string;
  batteryHealthPct?: number;
  batteryCycles?: number;
  photos: string[];
  imeiPhotoUrl?: string;
  gradesByArea: Record<string, string>;
  tests: Record<string, boolean>;
  locks: { icloud: boolean; google: boolean; mdm: boolean };
  wiped: boolean;
  wipeMethod?: string;
  originalParts?: boolean;
  replacedPartsDetail?: string;
  liquidDamage: boolean;
  notes?: string;
  invoiceNumber?: string;
  invoiceAbsentDeclared: boolean;
  checks: PublicPassportCheck[];
  repairs: RepairRecord[];
  timeline: { at: string; label: string }[];
  destinationLabel: string;
  reportHash?: string;
  warranty: {
    months: number;
    regretDays: number;
    text: string;
    termsVersion?: string;
    acceptedAt?: string;
    soldAt?: string;
    regretEndsAt?: string;
    warrantyEndsAt?: string;
  };
  checkValidityDays: number;
  officialLinks: { anatel: string; celularSeguro: string };
}

const DESTINATION_LABEL: Record<string, string> = {
  resale: "Revenda por empresa parceira",
  parts: "Aproveitamento de peças",
  recycling: "Reciclagem",
};

function passportTimeline(device: LotDevice, lot: Lot | null): { at: string; label: string }[] {
  const entries: { at: string; label: string }[] = [];
  if (lot) {
    entries.push({
      at: lot.createdAt,
      label: "Entrada — aparelho registrado no lote (sem dados pessoais do dono anterior)",
    });
  }
  const inspection = db.inspections.get(device.id);
  if (inspection?.finalizedAt) {
    entries.push({
      at: inspection.finalizedAt,
      label: `Testes e laudo finalizados — grade ${inspection.grade}`,
    });
  }
  for (const check of device.provenanceChecks ?? []) {
    entries.push({
      at: check.checkedAt,
      label: `Consulta ${CHECK_SOURCE_LABEL[check.source]} (IMEI ${maskImeiDigits(check.imei)}): ${CHECK_STATUS_LABEL[check.status]}${check.synthetic ? " [demonstração]" : ""}`,
    });
  }
  for (const repair of device.repairs ?? []) {
    entries.push({ at: repair.performedAt, label: `Reparo: ${repair.description}` });
  }
  if (device.passport) {
    entries.push({
      at: device.passport.issuedAt,
      label: `Passaporte emitido pela avaliação Desengaveta (código ${device.passport.code})`,
    });
    if (device.passport.revokedAt) {
      entries.push({
        at: device.passport.revokedAt,
        label: `Passaporte revogado: ${device.passport.revokeReason ?? "restrição registrada"}`,
      });
    }
  }
  if (device.warrantySale) {
    entries.push({
      at: device.warrantySale.soldAt,
      label: `Venda registrada pela vendedora parceira — arrependimento até ${device.warrantySale.regretEndsAt.slice(0, 10)}, garantia até ${device.warrantySale.warrantyEndsAt.slice(0, 10)}`,
    });
  }
  const destined = listEvents(device.id).find((e) => e.to === "DESTINED");
  if (destined && device.destination) {
    entries.push({
      at: destined.at,
      label: `Saída/destino: ${DESTINATION_LABEL[device.destination]}`,
    });
  }
  return entries.sort((a, b) => a.at.localeCompare(b.at));
}

/**
 * DTO público do passaporte por código. Sem PII: nada de nome/CPF do dono
 * anterior, costCenter, assetTag ou e-mail de quem consultou (só o rótulo
 * da organização). IMEI completo só aqui (capability + noindex).
 */
export function getPublicPassport(code: string): PublicPassport | null {
  ensureSeed();
  const target = code.trim().toUpperCase();
  if (!target) return null;
  const device = [...db.devices.values()].find(
    (d) => d.passport?.code.toUpperCase() === target,
  );
  if (!device?.passport) return null;
  const lot = db.lots.get(device.lotId) ?? null;
  const inspection = db.inspections.get(device.id);
  const policy = loadTrustPolicy();
  const synthetic = Boolean(device.passport.synthetic || lot?.isSynthetic);
  const grade = device.inspectedGrade ?? inspection?.grade ?? "G3";
  const checks: PublicPassportCheck[] = deviceImeis(device).flatMap((imei) =>
    (["anatel", "celular-seguro"] as OfficialCheckSource[]).map((source) => {
      const check = latestCheck(device.provenanceChecks ?? [], imei, source, {
        allowSynthetic: synthetic,
      });
      return {
        imei: normalizeImei(imei),
        imeiMasked: maskImeiDigits(imei),
        source,
        sourceLabel: CHECK_SOURCE_LABEL[source],
        status: check?.status ?? "nao-consultado",
        statusLabel: check
          ? CHECK_STATUS_LABEL[check.status]
          : CHECK_STATUS_LABEL["nao-consultado"],
        checkedAt: check?.checkedAt ?? null,
        checkedByLabel: check?.checkedByLabel ?? null,
        evidenceUrl: check?.evidenceUrl,
        expired: check ? isCheckExpired(check, policy) : false,
        synthetic: Boolean(check?.synthetic),
      };
    }),
  );
  return {
    code: device.passport.code,
    hash: device.passport.hash,
    issuedAt: device.passport.issuedAt,
    revokedAt: device.passport.revokedAt,
    revokeReason: device.passport.revokeReason,
    synthetic,
    deviceLabel: `${device.brand} ${device.model} · ${device.storageGb} GB`,
    brand: device.brand,
    model: device.model,
    storageGb: device.storageGb,
    imeis: deviceImeis(device).map(normalizeImei),
    grade,
    gradeLabel: gradeLabel(grade, policy),
    batteryHealthPct: inspection?.batteryHealthPct,
    batteryCycles: inspection?.batteryCycles,
    photos: [
      ...(inspection?.photos ?? []),
      ...(device.photos ?? [])
        .filter((ph) => ["frente", "verso", "bordas", "tela-ligada"].includes(ph.category))
        .map((ph) => `/api/v1/photos/${ph.id}`),
    ],
    imeiPhotoUrl:
      inspection?.imeiPhotoUrl ??
      (() => {
        const ph = (device.photos ?? []).find((x) => x.category === "imei");
        return ph ? `/api/v1/photos/${ph.id}` : undefined;
      })(),
    gradesByArea: inspection?.gradesByArea ?? {},
    tests: inspection?.tests ?? {},
    locks: inspection?.locks ?? { icloud: false, google: false, mdm: false },
    wiped: Boolean(inspection?.wiped),
    wipeMethod: inspection?.wipeMethod,
    originalParts: inspection
      ? (inspection.originalParts ?? !inspection.replacedParts)
      : undefined,
    replacedPartsDetail: inspection?.replacedPartsDetail,
    liquidDamage: Boolean(inspection?.liquidDamage),
    notes: inspection?.notes,
    invoiceNumber: device.invoiceNumber,
    invoiceAbsentDeclared: Boolean(device.invoiceAbsentDeclared),
    checks,
    repairs: device.repairs ?? [],
    timeline: passportTimeline(device, lot),
    destinationLabel: device.destination
      ? DESTINATION_LABEL[device.destination]
      : "Aguardando venda/destinação pela empresa parceira",
    reportHash: inspection?.reportHash,
    warranty: {
      months: policy.warrantyMonths,
      regretDays: policy.regretDays,
      text: warrantyText(policy),
      termsVersion: currentWarrantyAcceptance(device, { allowSynthetic: synthetic })
        ?.termsVersion,
      acceptedAt: currentWarrantyAcceptance(device, { allowSynthetic: synthetic })?.acceptedAt,
      soldAt: device.warrantySale?.soldAt,
      regretEndsAt: device.warrantySale?.regretEndsAt,
      warrantyEndsAt: device.warrantySale?.warrantyEndsAt,
    },
    checkValidityDays: policy.checkValidityDays,
    officialLinks: policy.officialLinks,
  };
}


// ---------------------------------------------------------------------------
// API v1 de parceiro: chaves, fotos, garantia e idempotência.
// Isolamento: a chave pertence a uma organização e só acessa aparelhos de
// lotes da própria org (company) ou atribuídos a ela (partner); org
// platform acessa tudo. Buyer não recebe chave de escrita.
// ---------------------------------------------------------------------------

export function orgCanAccessDevice(orgId: string, device: LotDevice): boolean {
  const org = db.orgs.get(orgId);
  if (!org) return false;
  if (org.type === "platform") return true;
  const lot = db.lots.get(device.lotId);
  if (!lot) return false;
  return lot.orgId === orgId || lot.partnerOrgId === orgId;
}

/** Usuário sintético da chave de API para reusar o domínio (eventos etc.). */
export function apiKeyActorUser(key: ApiKeyRecord): SessionUser {
  const org = db.orgs.get(key.orgId);
  return {
    id: `apikey:${key.id}`,
    name: `API — ${org?.name ?? key.orgId}`,
    email: `apikey+${key.prefix}@desengaveta.dev`,
    orgId: key.orgId,
    orgType: org?.type ?? "partner",
    role: org?.type === "platform" ? "admin" : org?.type === "company" ? "company" : "partner",
  };
}

export function createApiKey(
  input: { orgId: string; name: string; scopes: ApiScope[] },
  admin: SessionUser,
): { record: ApiKeyRecord; secret: string } {
  ensureSeed();
  ensureBatchOpsState();
  const org = db.orgs.get(input.orgId);
  if (!org) throw new Error("Organização não encontrada.");
  if (!input.name?.trim()) throw new Error("Dê um nome à chave (ex.: integração da loja).");
  const scopes = [...new Set(input.scopes)].filter((sc) => API_SCOPES.includes(sc));
  if (scopes.length === 0) throw new Error(`Informe ao menos um escopo: ${API_SCOPES.join(", ")}.`);
  const secret = `dg_live_${randomBytes(24).toString("base64url")}`;
  const record: ApiKeyRecord = {
    id: randomUUID(),
    orgId: org.id,
    name: input.name.trim(),
    prefix: secret.slice(0, 16),
    keyHash: createHash("sha256").update(secret).digest("hex"),
    scopes,
    createdAt: nowIso(),
    createdBy: admin.email,
  };
  db.apiKeys.set(record.id, record);
  return { record, secret };
}

export function listApiKeys(orgId?: string): Omit<ApiKeyRecord, "keyHash">[] {
  ensureSeed();
  ensureBatchOpsState();
  return [...db.apiKeys.values()]
    .filter((k) => !orgId || k.orgId === orgId)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .map(({ keyHash: _omit, ...rest }) => rest);
}

export function revokeApiKey(id: string): boolean {
  ensureSeed();
  ensureBatchOpsState();
  const key = db.apiKeys.get(id);
  if (!key || key.revokedAt) return false;
  key.revokedAt = nowIso();
  return true;
}

/** Autentica Bearer; compara hash em tempo constante e marca lastUsedAt. */
export function authenticateApiKey(secret: string): ApiKeyRecord | null {
  ensureSeed();
  ensureBatchOpsState();
  if (!secret || secret.length < 20) return null;
  const hash = Buffer.from(createHash("sha256").update(secret).digest("hex"), "hex");
  for (const key of db.apiKeys.values()) {
    if (key.revokedAt) continue;
    const stored = Buffer.from(key.keyHash, "hex");
    if (stored.length === hash.length && timingSafeEqual(stored, hash)) {
      key.lastUsedAt = nowIso();
      return key;
    }
  }
  return null;
}

export const MAX_PHOTOS_PER_DEVICE = 24;

export function addDevicePhoto(
  deviceId: string,
  input: Omit<DevicePhoto, "id" | "deviceId" | "uploadedAt">,
  user: SessionUser,
): DevicePhoto {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  device.photos ??= [];
  if (device.photos.length >= MAX_PHOTOS_PER_DEVICE) {
    throw new Error(`Limite de ${MAX_PHOTOS_PER_DEVICE} fotos por aparelho atingido.`);
  }
  const photo: DevicePhoto = {
    ...input,
    id: randomUUID(),
    deviceId,
    uploadedAt: nowIso(),
  };
  device.photos.push(photo);
  appendEvent("device", device.id, actorOf(user), device.state, device.state, {
    action: "photo_uploaded",
    photoId: photo.id,
    category: photo.category,
    sha256: photo.sha256,
    metadataRemoved: photo.metadataRemoved,
  });
  return photo;
}

export function findDevicePhoto(photoId: string): { device: LotDevice; photo: DevicePhoto } | null {
  ensureSeed();
  for (const device of db.devices.values()) {
    const photo = (device.photos ?? []).find((ph) => ph.id === photoId);
    if (photo) return { device, photo };
  }
  return null;
}

// --- Garantia ---------------------------------------------------------------

export function currentWarrantyAcceptance(
  device: LotDevice,
  opts: { allowSynthetic?: boolean } = {},
): WarrantyAcceptance | null {
  const terms = loadWarrantyTerms();
  const hash = warrantyTermsHash(terms);
  const candidates = (device.warrantyAcceptances ?? []).filter(
    (a) =>
      a.termsVersion === terms.version &&
      a.termsHash === hash &&
      (opts.allowSynthetic || !a.synthetic),
  );
  return candidates.sort((a, b) => b.acceptedAt.localeCompare(a.acceptedAt))[0] ?? null;
}

/** Aceite imutável dos termos vigentes pela vendedora parceira. */
export function acceptWarrantyTerms(
  deviceId: string,
  input: { termsVersion?: string; ip?: string; userAgent?: string },
  user: SessionUser,
): WarrantyAcceptance {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  const terms = loadWarrantyTerms();
  if (input.termsVersion && input.termsVersion !== terms.version) {
    throw new Error(
      `Versão de termos desatualizada: vigente é ${terms.version}. Busque GET /api/v1/warranty/terms e aceite a versão atual.`,
    );
  }
  const existing = currentWarrantyAcceptance(device);
  if (existing && existing.acceptedByOrgId === user.orgId) return existing;
  const acceptance: WarrantyAcceptance = {
    id: randomUUID(),
    termsVersion: terms.version,
    termsHash: warrantyTermsHash(terms),
    acceptedAt: nowIso(),
    acceptedByOrgId: user.orgId,
    acceptedByLabel: checkedByLabelOf(user),
    ip: input.ip,
    userAgent: input.userAgent?.slice(0, 300),
  };
  device.warrantyAcceptances = [...(device.warrantyAcceptances ?? []), acceptance];
  appendEvent("device", device.id, actorOf(user), device.state, device.state, {
    action: "warranty_terms_accepted",
    termsVersion: acceptance.termsVersion,
    termsHash: acceptance.termsHash,
  });
  return acceptance;
}

export function registerWarrantySale(
  deviceId: string,
  input: { soldAt?: string },
  user: SessionUser,
): WarrantySale {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  if (!currentWarrantyAcceptance(device)) {
    throw new Error("Aceite os termos de garantia vigentes antes de registrar a venda.");
  }
  if (device.warrantySale) {
    throw new Error("Venda já registrada para este aparelho (registro imutável).");
  }
  const soldAt = input.soldAt ? new Date(input.soldAt) : new Date();
  if (Number.isNaN(soldAt.getTime()) || soldAt.getTime() > Date.now() + 5 * 60 * 1000) {
    throw new Error("Data da venda inválida ou no futuro.");
  }
  const deadlines = warrantyDeadlines(soldAt.toISOString());
  const sale: WarrantySale = {
    soldAt: deadlines.soldAt,
    regretEndsAt: deadlines.regretEndsAt,
    warrantyEndsAt: deadlines.warrantyEndsAt,
    registeredAt: nowIso(),
    registeredByOrgId: user.orgId,
  };
  device.warrantySale = sale;
  if (!device.destination) device.destination = "resale";
  appendEvent("device", device.id, actorOf(user), device.state, device.state, {
    action: "warranty_sale_registered",
    soldAt: sale.soldAt,
    regretEndsAt: sale.regretEndsAt,
    warrantyEndsAt: sale.warrantyEndsAt,
  });
  return sale;
}

export function openWarrantyClaim(
  deviceId: string,
  input: { kind: ClaimKind; description: string },
  user: SessionUser,
): WarrantyClaim {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  if (!device.warrantySale) {
    throw new Error("Sem venda registrada não há garantia para acionar.");
  }
  if (!input.description?.trim()) throw new Error("Descreva o defeito ou o motivo da devolução.");
  const deadlines = warrantyDeadlines(device.warrantySale.soldAt);
  const openedAt = nowIso();
  const within = claimWithinDeadline(input.kind, openedAt, deadlines);
  const claim: WarrantyClaim = {
    id: randomUUID(),
    kind: input.kind,
    description: input.description.trim().slice(0, 2000),
    status: "aberto",
    openedAt,
    openedByOrgId: user.orgId,
    withinDeadline: within,
    updatedAt: openedAt,
  };
  device.warrantyClaims = [...(device.warrantyClaims ?? []), claim];
  appendEvent("device", device.id, actorOf(user), device.state, device.state, {
    action: "warranty_claim_opened",
    claimId: claim.id,
    kind: claim.kind,
    withinDeadline: within,
  });
  return claim;
}

export function updateWarrantyClaim(
  deviceId: string,
  claimId: string,
  input: { status: ClaimStatus; resolution?: string },
  user: SessionUser,
): WarrantyClaim {
  ensureSeed();
  const device = db.devices.get(deviceId);
  if (!device) throw new Error("Aparelho não encontrado.");
  const claim = (device.warrantyClaims ?? []).find((c) => c.id === claimId);
  if (!claim) throw new Error("Acionamento não encontrado.");
  claim.status = input.status;
  if (input.resolution?.trim()) claim.resolution = input.resolution.trim().slice(0, 2000);
  claim.updatedAt = nowIso();
  appendEvent("device", device.id, actorOf(user), device.state, device.state, {
    action: "warranty_claim_updated",
    claimId: claim.id,
    status: claim.status,
  });
  return claim;
}

// --- Idempotência -----------------------------------------------------------

export function getIdempotencyRecord(id: string): IdempotencyRecord | null {
  ensureSeed();
  ensureBatchOpsState();
  return db.idempotency.get(id) ?? null;
}

export function saveIdempotencyRecord(record: IdempotencyRecord): void {
  ensureBatchOpsState();
  db.idempotency.set(record.id, record);
}

// ---------------------------------------------------------------------------
// Snapshot (persistência no Postgres via lib/persistence.ts)
// ---------------------------------------------------------------------------
export interface StoreSnapshot {
  version: 1;
  orgs: Organization[];
  users: SessionUser[];
  leads: Lead[];
  lots: Lot[];
  devices: LotDevice[];
  inspections: [string, Inspection][];
  proposals: [string, Proposal][];
  prequotes: [string, PrequoteResult][];
  settlements: [string, Settlement][];
  certificates: [string, Certificate][];
  bids: Bid[];
  events: StoreEvent[];
  /** Fase 3 (reconciliação): rodadas do piloto. Opcional por compat.:
   *  snapshots v1 gravados antes desta união não têm o campo. */
  rounds?: PilotRound[];
  /** Operação B2B: opcionais por compatibilidade com snapshots v1 antigos. */
  batchCertificates?: [string, BatchCertificate][];
  transactions?: TransactionRecord[];
  importBatches?: ImportBatchRecord[];
  /** API v1: opcionais por compatibilidade com snapshots antigos. */
  apiKeys?: ApiKeyRecord[];
  idempotency?: IdempotencyRecord[];
  seeded: boolean;
  lotCounter: number;
}

export function serializeStore(): StoreSnapshot {
  ensureSeed();
  ensureBatchOpsState();
  return {
    version: 1,
    orgs: [...db.orgs.values()],
    users: [...db.users.values()],
    leads: [...db.leads.values()],
    lots: [...db.lots.values()],
    devices: [...db.devices.values()],
    inspections: [...db.inspections.entries()],
    proposals: [...db.proposals.entries()],
    prequotes: [...db.prequotes.entries()],
    settlements: [...db.settlements.entries()],
    certificates: [...db.certificates.entries()],
    bids: db.bids,
    events: db.events,
    rounds: [...db.rounds.values()],
    batchCertificates: [...db.batchCertificates.entries()],
    transactions: db.transactions,
    importBatches: db.importBatches,
    apiKeys: [...db.apiKeys.values()],
    idempotency: [...db.idempotency.values()],
    seeded: db.seeded,
    lotCounter: db.lotCounter,
  };
}

export function restoreStore(snapshot: StoreSnapshot): void {
  if (snapshot.version !== 1) throw new Error("Snapshot incompatível.");
  db.orgs = new Map(snapshot.orgs.map((o) => [o.id, o]));
  db.users = new Map(snapshot.users.map((u) => [u.id, u]));
  db.leads = new Map(snapshot.leads.map((l) => [l.id, l]));
  db.lots = new Map(snapshot.lots.map((l) => [l.id, l]));
  db.devices = new Map(snapshot.devices.map((d) => [d.id, d]));
  db.inspections = new Map(snapshot.inspections);
  db.proposals = new Map(snapshot.proposals);
  db.prequotes = new Map(snapshot.prequotes);
  db.settlements = new Map(snapshot.settlements);
  db.certificates = new Map(snapshot.certificates);
  db.bids = snapshot.bids;
  db.events = snapshot.events;
  db.rounds = new Map((snapshot.rounds ?? []).map((r) => [r.id, r]));
  db.batchCertificates = new Map(snapshot.batchCertificates ?? []);
  db.transactions = snapshot.transactions ?? [];
  db.importBatches = snapshot.importBatches ?? [];
  db.apiKeys = new Map((snapshot.apiKeys ?? []).map((k) => [k.id, k]));
  db.idempotency = new Map((snapshot.idempotency ?? []).map((r) => [r.id, r]));
  db.seeded = snapshot.seeded;
  db.lotCounter = snapshot.lotCounter;
  if (!db.seeded) ensureSeed();
}

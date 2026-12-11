// Versões da tabela de preços (Fase 3.2) — registro versionado em
// data/price-table-versions.json + arquivos de entradas em data/.
// Ciclo de vida: DRAFT -> IN_REVIEW -> PUBLISHED -> ARCHIVED.
// PRICE_DATA_VERIFIED é DERIVADO: só é true quando a versão ativa está
// PUBLISHED e tem revisor humano registrado (e o kill-switch de ambiente
// não está desligado). A variável sozinha nunca verifica nada.
import fs from "fs";
import path from "path";
import Papa from "papaparse";
import type { Grade, PriceModel, PricesData } from "./prices";

export type PriceTableStatus = "DRAFT" | "IN_REVIEW" | "PUBLISHED" | "ARCHIVED";

export interface PriceTableVersionMeta {
  version: string;
  status: PriceTableStatus;
  source: string;
  file: string;
  collectedBy: string | null;
  reviewedBy: string | null;
  reviewedAt: string | null;
  notes?: string;
}

export interface PriceTableRegistry {
  activeVersion: string;
  versions: PriceTableVersionMeta[];
}

/** Versão do Aferi Spec usada pelo piloto (congelada nos lotes — Fase 3.3). */
export const SPEC_VERSION = "0.1.0";

const DATA_DIR = path.resolve(process.cwd(), "../../data");
export const PRICE_TABLES_DIR = path.join(DATA_DIR, "price-tables");

const FALLBACK_REGISTRY: PriceTableRegistry = {
  activeVersion: "v0.1.0-amostra",
  versions: [
    {
      version: "v0.1.0-amostra",
      status: "DRAFT",
      source: "sample (demonstracao sintetica)",
      file: "prices.sample.json",
      collectedBy: null,
      reviewedBy: null,
      reviewedAt: null,
    },
  ],
};

export function loadPriceTableRegistry(): PriceTableRegistry {
  try {
    const raw = fs.readFileSync(path.join(DATA_DIR, "price-table-versions.json"), "utf-8");
    const parsed = JSON.parse(raw) as PriceTableRegistry;
    if (!Array.isArray(parsed.versions) || parsed.versions.length === 0) return FALLBACK_REGISTRY;
    return parsed;
  } catch {
    return FALLBACK_REGISTRY;
  }
}

export function savePriceTableRegistry(registry: PriceTableRegistry): void {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(
    path.join(DATA_DIR, "price-table-versions.json"),
    JSON.stringify(registry, null, 2) + "\n",
    "utf-8",
  );
}

export function getPriceVersion(
  registry: PriceTableRegistry,
  version?: string,
): PriceTableVersionMeta | undefined {
  const wanted = version ?? registry.activeVersion;
  return registry.versions.find((v) => v.version === wanted);
}

export function getActivePriceVersion(
  registry: PriceTableRegistry = loadPriceTableRegistry(),
): PriceTableVersionMeta | undefined {
  return getPriceVersion(registry);
}

/**
 * Flag derivada: true somente se a versão está PUBLISHED, tem revisor
 * humano, e o kill-switch PRICE_DATA_VERIFIED=false não está ativo.
 * (Ao publicar de verdade, remova o kill-switch do ambiente — são dois
 * atos intencionais distintos.)
 */
export function deriveVerified(
  meta: PriceTableVersionMeta | undefined,
  envValue: string | undefined = process.env.PRICE_DATA_VERIFIED,
): boolean {
  if (!meta) return false;
  if (envValue === "false") return false;
  return meta.status === "PUBLISHED" && Boolean(meta.reviewedBy);
}

export const STATUS_FLOW: Record<PriceTableStatus, PriceTableStatus[]> = {
  DRAFT: ["IN_REVIEW", "ARCHIVED"],
  IN_REVIEW: ["PUBLISHED", "DRAFT", "ARCHIVED"],
  PUBLISHED: ["ARCHIVED"],
  ARCHIVED: [],
};

export function transitionPriceVersion(
  meta: PriceTableVersionMeta,
  to: PriceTableStatus,
  opts: { reviewedBy?: string | null; now?: string } = {},
): PriceTableVersionMeta {
  if (!STATUS_FLOW[meta.status].includes(to)) {
    throw new Error(`Transição inválida de tabela de preços: ${meta.status} → ${to}.`);
  }
  const reviewedBy = opts.reviewedBy ?? meta.reviewedBy;
  if (to === "PUBLISHED" && !reviewedBy) {
    throw new Error(
      "Publicar exige revisor humano registrado (reviewedBy). Sem revisão, sem publicação.",
    );
  }
  return {
    ...meta,
    status: to,
    reviewedBy: to === "PUBLISHED" ? reviewedBy : meta.reviewedBy,
    reviewedAt: to === "PUBLISHED" ? (opts.now ?? new Date().toISOString()) : meta.reviewedAt,
  };
}

/** Lê o arquivo de entradas da versão ativa e aplica a flag derivada. */
export function loadActivePrices(): {
  meta: PriceTableVersionMeta | undefined;
  data: PricesData | null;
} {
  const registry = loadPriceTableRegistry();
  const meta = getActivePriceVersion(registry);
  if (!meta) return { meta, data: null };
  const candidates = [
    path.join(DATA_DIR, meta.file),
    path.join(PRICE_TABLES_DIR, path.basename(meta.file)),
  ];
  for (const file of candidates) {
    try {
      const raw = fs.readFileSync(file, "utf-8");
      const parsed = JSON.parse(raw) as PricesData;
      return { meta, data: { ...parsed, verified: deriveVerified(meta) } };
    } catch {
      /* tenta o próximo caminho */
    }
  }
  return { meta, data: null };
}

/** Persiste uma nova versão importada (rascunho) em data/price-tables/. */
export function persistPriceVersion(
  meta: PriceTableVersionMeta,
  data: PricesData,
): PriceTableRegistry {
  const registry = loadPriceTableRegistry();
  if (registry.versions.some((v) => v.version === meta.version)) {
    throw new Error(`Versão de tabela já existe: ${meta.version}`);
  }
  fs.mkdirSync(PRICE_TABLES_DIR, { recursive: true });
  const fileName = `${meta.version}.json`;
  fs.writeFileSync(
    path.join(PRICE_TABLES_DIR, fileName),
    JSON.stringify(data, null, 2) + "\n",
    "utf-8",
  );
  const next: PriceTableRegistry = {
    activeVersion: registry.activeVersion,
    versions: [...registry.versions, { ...meta, file: `price-tables/${fileName}` }],
  };
  savePriceTableRegistry(next);
  return next;
}

// ---------------------------------------------------------------------------
// Importação CSV validada
// ---------------------------------------------------------------------------

export interface PriceCsvRow {
  brand: string;
  model: string;
  storageGb: number;
  resale: Record<Grade, number>;
  source?: string;
  collectedAt?: string;
  collectedBy?: string;
  reviewedBy?: string;
  notes?: string;
}

export interface PriceValidationIssue {
  line: number;
  code: string;
  message: string;
}

export interface PriceValidationResult {
  entries: PriceModel[];
  rows: PriceCsvRow[];
  errors: PriceValidationIssue[];
  warnings: PriceValidationIssue[];
}

const GRADES: Grade[] = ["G1", "G2", "G3", "G4", "G5"];

function catalogKey(brand: string, model: string, storageGb: number): string {
  return `${brand.trim().toLowerCase()}|${model.trim().toLowerCase()}|${storageGb}`;
}

export function parsePriceCsv(csv: string): Record<string, string>[] {
  const parsed = Papa.parse<Record<string, string>>(csv, {
    header: true,
    skipEmptyLines: true,
  });
  if (parsed.errors.length > 0) {
    throw new Error(`CSV inválido: ${parsed.errors.map((e) => e.message).join("; ")}`);
  }
  return parsed.data;
}

/**
 * Valida linhas importadas contra o catálogo conhecido (modelos existentes).
 * Erros bloqueiam a importação; avisos (outlier, lacuna, não-monotonicidade)
 * são registrados para revisão humana — nunca corrigidos automaticamente.
 */
export function validatePriceRows(
  rawRows: Record<string, string>[],
  catalog: PriceModel[],
): PriceValidationResult {
  const errors: PriceValidationIssue[] = [];
  const warnings: PriceValidationIssue[] = [];
  const rows: PriceCsvRow[] = [];
  const seen = new Set<string>();
  const catalogByKey = new Map(catalog.map((m) => [catalogKey(m.brand, m.model, m.storage_gb), m]));

  rawRows.forEach((raw, idx) => {
    const line = idx + 2; // cabeçalho é a linha 1
    const brand = (raw.brand ?? "").trim();
    const model = (raw.model ?? "").trim();
    const storageGb = Number(raw.storage_gb ?? raw.storageGb);
    if (!brand || !model) {
      errors.push({ line, code: "missing-model", message: "brand/model obrigatórios." });
      return;
    }
    if (!Number.isInteger(storageGb) || storageGb <= 0) {
      errors.push({
        line,
        code: "invalid-storage",
        message: `storage_gb inválido: "${raw.storage_gb}".`,
      });
      return;
    }
    const key = catalogKey(brand, model, storageGb);
    if (seen.has(key)) {
      errors.push({
        line,
        code: "duplicate",
        message: `Entrada duplicada para ${brand} ${model} ${storageGb}GB.`,
      });
      return;
    }
    seen.add(key);
    if (!catalogByKey.has(key)) {
      errors.push({
        line,
        code: "unknown-model",
        message: `Modelo fora do catálogo conhecido: ${brand} ${model} ${storageGb}GB. Cadastre no catálogo antes de precificar.`,
      });
      return;
    }
    const resale = {} as Record<Grade, number>;
    let valid = true;
    for (const g of GRADES) {
      const v = Number(raw[g]);
      if (!Number.isFinite(v) || v <= 0) {
        errors.push({
          line,
          code: "invalid-price",
          message: `Preço ${g} inválido ou ausente: "${raw[g]}".`,
        });
        valid = false;
        break;
      }
      resale[g] = v;
    }
    if (!valid) return;

    // Não-monotonicidade: preço deve cair (ou manter) de G1 a G5.
    for (let i = 1; i < GRADES.length; i++) {
      if (resale[GRADES[i]] > resale[GRADES[i - 1]]) {
        warnings.push({
          line,
          code: "non-monotonic",
          message: `Preço sobe de ${GRADES[i - 1]} para ${GRADES[i]} — confira a coleta.`,
        });
        break;
      }
    }
    // Outlier em relação à mediana do catálogo para o mesmo modelo/grade.
    const cat = catalogByKey.get(key)!;
    for (const g of GRADES) {
      const ref = cat.resale_expected_brl[g];
      if (ref > 0 && (resale[g] > ref * 2.5 || resale[g] < ref * 0.4)) {
        warnings.push({
          line,
          code: "outlier",
          message: `Preço ${g} de R$ ${resale[g]} foge da referência do catálogo (R$ ${ref}).`,
        });
        break;
      }
    }
    rows.push({
      brand,
      model,
      storageGb,
      resale,
      source: raw.source?.trim() || undefined,
      collectedAt: raw.collected_at?.trim() || undefined,
      collectedBy: raw.collected_by?.trim() || undefined,
      reviewedBy: raw.reviewed_by?.trim() || undefined,
      notes: raw.notes?.trim() || undefined,
    });
  });

  // Lacunas: modelos do catálogo sem nenhuma entrada na importação.
  for (const m of catalog) {
    if (!seen.has(catalogKey(m.brand, m.model, m.storage_gb))) {
      warnings.push({
        line: 0,
        code: "gap",
        message: `Sem preço nesta versão: ${m.brand} ${m.model} ${m.storage_gb}GB (lacuna de cobertura).`,
      });
    }
  }

  return {
    entries: rows.map((r) => ({
      brand: r.brand,
      model: r.model,
      storage_gb: r.storageGb,
      resale_expected_brl: r.resale,
    })),
    rows,
    errors,
    warnings,
  };
}

// ---------------------------------------------------------------------------
// Diff entre versões e cobertura
// ---------------------------------------------------------------------------

export interface PriceDiffChange {
  key: string;
  grade: Grade;
  from: number;
  to: number;
  deltaPct: number;
}

export interface PriceDiff {
  added: string[];
  removed: string[];
  changed: PriceDiffChange[];
  unchanged: number;
}

export function diffPriceTables(a: PriceModel[], b: PriceModel[]): PriceDiff {
  const mapA = new Map(a.map((m) => [catalogKey(m.brand, m.model, m.storage_gb), m]));
  const mapB = new Map(b.map((m) => [catalogKey(m.brand, m.model, m.storage_gb), m]));
  const label = (m: PriceModel) => `${m.brand} ${m.model} ${m.storage_gb}GB`;
  const added = [...mapB.values()]
    .filter((m) => !mapA.has(catalogKey(m.brand, m.model, m.storage_gb)))
    .map(label);
  const removed = [...mapA.values()]
    .filter((m) => !mapB.has(catalogKey(m.brand, m.model, m.storage_gb)))
    .map(label);
  const changed: PriceDiffChange[] = [];
  let unchanged = 0;
  for (const [key, mb] of mapB) {
    const ma = mapA.get(key);
    if (!ma) continue;
    let diffForModel = false;
    for (const g of GRADES) {
      const from = ma.resale_expected_brl[g];
      const to = mb.resale_expected_brl[g];
      if (from !== to) {
        diffForModel = true;
        changed.push({
          key: label(mb),
          grade: g,
          from,
          to,
          deltaPct: from === 0 ? 100 : ((to - from) / from) * 100,
        });
      }
    }
    if (!diffForModel) unchanged += 1;
  }
  return { added, removed, changed, unchanged };
}

export interface DeviceRef {
  brand: string;
  model: string;
  storageGb: number;
}

export interface CoverageReport {
  totalDevices: number;
  covered: number;
  coveragePct: number | null;
  uncoveredLabels: string[];
}

/** Cobertura: quantos aparelhos (por modelo/capacidade) têm preço na tabela. */
export function priceCoverage(devices: DeviceRef[], prices: PricesData): CoverageReport {
  const keys = new Set(prices.models.map((m) => catalogKey(m.brand, m.model, m.storage_gb)));
  const uncovered = new Set<string>();
  let covered = 0;
  for (const d of devices) {
    if (keys.has(catalogKey(d.brand, d.model, d.storageGb))) covered += 1;
    else uncovered.add(`${d.brand} ${d.model} ${d.storageGb}GB`);
  }
  return {
    totalDevices: devices.length,
    covered,
    coveragePct: devices.length === 0 ? null : (covered / devices.length) * 100,
    uncoveredLabels: [...uncovered].sort(),
  };
}

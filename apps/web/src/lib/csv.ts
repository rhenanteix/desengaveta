// Importação de lote por planilha (CSV ou XLSX): parse + validação linha
// a linha. CSV via papaparse; XLSX via exceljs — os dois convergem para
// `rowsToDevices`, então Luhn, duplicidade e match de catálogo valem igual.
// Colunas canônicas: imei, brand, model, storage_gb, acquired_year (opc),
// declared_grade (opc), accessories, mdm_status, asset_tag (opc),
// cost_center (opc), observation (opc). Aliases aceitos (PT/EN): modelo,
// capacidade, observacao/obs, marca etc. — ver HEADER_ALIASES.
import Papa from "papaparse";
import ExcelJS from "exceljs";
import { validateImeiLuhn } from "@desengaveta/integrations";
import { findModel, loadPrices, type Grade, type PricesData } from "./prices";

export interface CsvRowInput {
  imei: string;
  brand: string;
  model: string;
  storageGb: number;
  acquiredYear?: number;
  declaredGrade?: Grade;
  accessories?: string;
  mdmStatus: "unlocked" | "locked" | "unknown";
  assetTag?: string;
  costCenter?: string;
  imeiValid: boolean;
  observation?: string;
}

export interface CsvError {
  row: number; // 1-based, contando o cabeçalho como linha 1
  field: string;
  message: string;
}

export interface CsvParseResult {
  devices: CsvRowInput[];
  errors: CsvError[];
  totalRows: number;
}

export const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_XLSX_BYTES = 5 * 1024 * 1024; // 5 MB
export const MAX_CSV_ROWS = 500;

const GRADES = new Set(["G1", "G2", "G3", "G4", "G5"]);
const MDM = new Set(["unlocked", "locked", "unknown"]);

/** Cabeçalho normalizado (minúsculo, sem acento) -> campo canônico. */
const HEADER_ALIASES: Record<string, string> = {
  imei: "imei",
  brand: "brand",
  marca: "brand",
  model: "model",
  modelo: "model",
  storage_gb: "storage_gb",
  storagegb: "storage_gb",
  storage: "storage_gb",
  capacidade: "storage_gb",
  capacidade_gb: "storage_gb",
  acquired_year: "acquired_year",
  ano: "acquired_year",
  ano_aquisicao: "acquired_year",
  declared_grade: "declared_grade",
  grade: "declared_grade",
  grau: "declared_grade",
  accessories: "accessories",
  acessorios: "accessories",
  mdm_status: "mdm_status",
  mdm: "mdm_status",
  asset_tag: "asset_tag",
  patrimonio: "asset_tag",
  tag: "asset_tag",
  cost_center: "cost_center",
  centro_custo: "cost_center",
  centro_de_custo: "cost_center",
  observacao: "observation",
  observation: "observation",
  obs: "observation",
  nota: "observation",
  notas: "observation",
  notes: "observation",
};

function normalizeText(text: string): string {
  return text
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim()
    .replace(/\s+/g, " ");
}

function tokensOf(text: string): string[] {
  const n = normalizeText(text);
  return n ? n.split(" ") : [];
}

function canonicalHeader(header: string): string {
  const normalized = normalizeText(header).replace(/ /g, "_");
  return HEADER_ALIASES[normalized] ?? normalized;
}

/**
 * Match aproximado do texto livre da planilha ("Samsung Galaxy A54 5G",
 * "galaxy a54", sem marca) contra o catálogo de preços. Casa quando todos
 * os tokens de marca+modelo do catálogo aparecem na entrada (ou ≥80% com a
 * marca presente). Retorna a entrada canônica ou null.
 */
export function matchCatalogModel(
  prices: PricesData,
  brandRaw: string,
  modelRaw: string,
  storageGb?: number,
): { brand: string; model: string } | null {
  const inputTokens = new Set(tokensOf(`${brandRaw} ${modelRaw}`));
  if (inputTokens.size === 0) return null;
  let best: { brand: string; model: string; score: number; storageMatch: boolean } | null = null;
  for (const entry of prices.models) {
    const brandTokens = tokensOf(entry.brand);
    const modelTokens = tokensOf(entry.model);
    const entryTokens = [...brandTokens, ...modelTokens];
    const hit = entryTokens.filter((t) => inputTokens.has(t)).length;
    const allRatio = entryTokens.length === 0 ? 0 : hit / entryTokens.length;
    const modelHit =
      modelTokens.length === 0
        ? 0
        : modelTokens.filter((t) => inputTokens.has(t)).length / modelTokens.length;
    const brandHit =
      brandTokens.length === 0
        ? 0
        : brandTokens.filter((t) => inputTokens.has(t)).length / brandTokens.length;
    // Aceita: modelo inteiro presente no texto (marca implícita no nome,
    // ex.: "iPhone 13" → Apple), marca+modelo inteiros, ou ≥80% com marca.
    if (!(modelHit === 1 || allRatio === 1 || (allRatio >= 0.8 && brandHit === 1))) continue;
    const score = modelHit * 2 + brandHit + allRatio;
    const storageMatch = storageGb !== undefined && entry.storage_gb === storageGb;
    if (
      !best ||
      score > best.score ||
      (score === best.score && storageMatch && !best.storageMatch)
    ) {
      best = { brand: entry.brand, model: entry.model, score, storageMatch };
    }
  }
  return best ? { brand: best.brand, model: best.model } : null;
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return "";
  if (typeof value === "number") return String(Math.trunc(value));
  if (typeof value === "string") return value.trim();
  if (typeof value === "object") {
    const v = value as { text?: unknown; result?: unknown; richText?: { text: string }[] };
    if (typeof v.text === "string") return v.text.trim();
    if (Array.isArray(v.richText)) return v.richText.map((r) => r.text).join("").trim();
    if (v.result !== undefined) return cellText(v.result);
  }
  return String(value).trim();
}

function parseStorage(raw: string): number {
  const match = raw.match(/\d+/);
  return match ? Number(match[0]) : Number.NaN;
}

/** Validação linha a linha compartilhada por CSV e XLSX. */
export function rowsToDevices(
  rows: Record<string, unknown>[],
  existingImeis: Set<string>,
  prices: PricesData = loadPrices(),
): CsvParseResult {
  const errors: CsvError[] = [];
  const devices: CsvRowInput[] = [];
  const seen = new Set<string>();

  if (rows.length > MAX_CSV_ROWS) {
    errors.push({
      row: 0,
      field: "csv",
      message: `A planilha tem ${rows.length} linhas; o limite é ${MAX_CSV_ROWS}.`,
    });
    return { devices, errors, totalRows: rows.length };
  }

  rows.forEach((raw, idx) => {
    const rowNum = idx + 2; // linha 1 = cabeçalho
    const imei = cellText(raw.imei).replace(/[\s-]/g, "");
    let brand = cellText(raw.brand);
    let model = cellText(raw.model);
    const storageGb = parseStorage(cellText(raw.storage_gb));
    const acquiredRaw = cellText(raw.acquired_year);
    const gradeRaw = cellText(raw.declared_grade).toUpperCase();
    const mdmRaw = cellText(raw.mdm_status || "unknown").toLowerCase();
    const observation = cellText(raw.observation) || undefined;

    let valid = true;
    const fail = (field: string, message: string) => {
      errors.push({ row: rowNum, field, message });
      valid = false;
    };

    if (!imei) fail("imei", "IMEI obrigatório.");
    else if (!/^\d{15}$/.test(imei)) {
      fail("imei", "IMEI deve ter 15 dígitos.");
    } else if (!validateImeiLuhn(imei)) {
      fail("imei", "IMEI inválido (dígito verificador Luhn).");
    } else if (seen.has(imei) || existingImeis.has(imei)) {
      fail("imei", "IMEI duplicado na planilha ou já presente no lote.");
    }

    if (!model) fail("model", "Modelo obrigatório.");

    if (!Number.isInteger(storageGb) || storageGb <= 0) {
      fail("storage_gb", "Capacidade (GB) deve ser um número inteiro maior que zero.");
    }

    let acquiredYear: number | undefined;
    if (acquiredRaw) {
      acquiredYear = Number(acquiredRaw);
      const yearNow = new Date().getFullYear();
      if (!Number.isInteger(acquiredYear) || acquiredYear < 2008 || acquiredYear > yearNow) {
        fail("acquired_year", `Ano de aquisição inválido (2008–${yearNow}).`);
      }
    }

    let declaredGrade: Grade | undefined;
    if (gradeRaw) {
      if (!GRADES.has(gradeRaw)) fail("declared_grade", "Grade deve ser G1, G2, G3, G4 ou G5.");
      else declaredGrade = gradeRaw as Grade;
    }

    if (!MDM.has(mdmRaw)) {
      fail("mdm_status", "mdm_status deve ser unlocked, locked ou unknown.");
    }

    // Catálogo: exato primeiro; sem match exato, match aproximado do texto
    // livre (marca pode vir embutida no modelo). Ambos são avisos não
    // bloqueantes (field "model") — exceto modelo ausente, já barrado acima.
    if (model && Number.isInteger(storageGb) && storageGb > 0) {
      const found = findModel(prices, brand, model, storageGb);
      if (!found) {
        const fuzzy = matchCatalogModel(prices, brand, model, storageGb);
        if (fuzzy) {
          errors.push({
            row: rowNum,
            field: "model",
            message: `Modelo reconhecido pelo catálogo: ${fuzzy.brand} ${fuzzy.model} ${storageGb}GB.`,
          });
          brand = fuzzy.brand;
          model = fuzzy.model;
        } else {
          errors.push({
            row: rowNum,
            field: "model",
            message: `Modelo "${brand} ${model} ${storageGb}GB" fora da tabela de preços — entrará com alerta "sem preço".`,
          });
        }
      }
    }

    if (!brand) fail("brand", "Marca obrigatória (ou modelo reconhecível pelo catálogo).");
    if (!valid) return;
    seen.add(imei);
    devices.push({
      imei,
      brand,
      model,
      storageGb,
      acquiredYear,
      declaredGrade,
      accessories: cellText(raw.accessories) || undefined,
      mdmStatus: mdmRaw as CsvRowInput["mdmStatus"],
      assetTag: cellText(raw.asset_tag) || undefined,
      costCenter: cellText(raw.cost_center) || undefined,
      imeiValid: true,
      observation,
    });
  });

  return { devices, errors, totalRows: rows.length };
}

export function parseLotCsv(text: string, existingImeis: Set<string>): CsvParseResult {
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => canonicalHeader(h),
  });
  const result = rowsToDevices(parsed.data ?? [], existingImeis);
  for (const e of parsed.errors) {
    result.errors.push({
      row: (e.row ?? 0) + 1,
      field: "csv",
      message: `Erro de leitura do CSV: ${e.message}`,
    });
  }
  return result;
}

/** XLSX: lê a primeira planilha (cabeçalho na linha 1) via exceljs. */
export async function parseLotXlsx(
  data: ArrayBuffer,
  existingImeis: Set<string>,
): Promise<CsvParseResult> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(data);
  const sheet = workbook.worksheets[0];
  if (!sheet) {
    return {
      devices: [],
      errors: [{ row: 0, field: "csv", message: "A planilha não tem abas legíveis." }],
      totalRows: 0,
    };
  }
  const values = sheet.getSheetValues() as unknown[][];
  const headerRow = (values[1] ?? []).map((h) => canonicalHeader(cellText(h)));
  const rows: Record<string, unknown>[] = [];
  for (let i = 2; i < values.length; i++) {
    const line = values[i] ?? [];
    if (line.every((c) => cellText(c) === "")) continue;
    const record: Record<string, unknown> = {};
    headerRow.forEach((key, col) => {
      if (key) record[key] = line[col + 1] ?? "";
    });
    rows.push(record);
  }
  return rowsToDevices(rows, existingImeis);
}

/** Gera o conteúdo do modelo CSV para download. */
export function lotCsvTemplate(): string {
  return [
    "imei,brand,model,storage_gb,acquired_year,declared_grade,accessories,mdm_status,asset_tag,cost_center,observation",
    "490154203237518,Apple,iPhone 13,128,2022,G2,carregador;cabo,unlocked,AT-001,TI,Tela original",
    "356938035643809,Samsung,Galaxy A54,128,2023,G3,,unknown,,,Aparelho de frota",
    "",
  ].join("\n");
}

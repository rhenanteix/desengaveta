// Importação de lote por CSV: parse (papaparse) + validação linha a linha.
// Colunas: imei, brand, model, storage_gb, acquired_year (opcional),
// declared_grade (opcional), accessories, mdm_status (unlocked/locked/unknown),
// asset_tag (opcional), cost_center (opcional).
import Papa from "papaparse";
import { validateImeiLuhn } from "@desengaveta/integrations";
import { findModel, loadPrices, type Grade } from "./prices";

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

const GRADES = new Set(["G1", "G2", "G3", "G4", "G5"]);
const MDM = new Set(["unlocked", "locked", "unknown"]);

export const MAX_CSV_BYTES = 2 * 1024 * 1024; // 2 MB
export const MAX_CSV_ROWS = 500;

export function parseLotCsv(
  text: string,
  existingImeis: Set<string>,
): CsvParseResult {
  const prices = loadPrices();
  const parsed = Papa.parse<Record<string, string>>(text, {
    header: true,
    skipEmptyLines: true,
    transformHeader: (h) => h.trim().toLowerCase(),
  });

  const errors: CsvError[] = [];
  const devices: CsvRowInput[] = [];
  const seen = new Set<string>();

  if (parsed.errors.length > 0) {
    for (const e of parsed.errors) {
      errors.push({
        row: (e.row ?? 0) + 1,
        field: "csv",
        message: `Erro de leitura do CSV: ${e.message}`,
      });
    }
  }

  const rows = parsed.data ?? [];
  if (rows.length > MAX_CSV_ROWS) {
    errors.push({
      row: 0,
      field: "csv",
      message: `O arquivo tem ${rows.length} linhas; o limite é ${MAX_CSV_ROWS}.`,
    });
    return { devices, errors, totalRows: rows.length };
  }

  rows.forEach((raw, idx) => {
    const rowNum = idx + 2; // linha 1 = cabeçalho
    const imei = (raw.imei ?? "").trim();
    const brand = (raw.brand ?? "").trim();
    const model = (raw.model ?? "").trim();
    const storageRaw = (raw.storage_gb ?? "").trim();
    const acquiredRaw = (raw.acquired_year ?? "").trim();
    const gradeRaw = (raw.declared_grade ?? "").trim().toUpperCase();
    const mdmRaw = (raw.mdm_status ?? "unknown").trim().toLowerCase();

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
      fail("imei", "IMEI duplicado no arquivo ou já presente no lote.");
    }

    if (!brand) fail("brand", "Marca obrigatória.");
    if (!model) fail("model", "Modelo obrigatório.");

    const storageGb = Number(storageRaw);
    if (!storageRaw || !Number.isInteger(storageGb) || storageGb <= 0) {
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

    if (brand && model && Number.isInteger(storageGb) && storageGb > 0) {
      const found = findModel(prices, brand, model, storageGb);
      if (!found) {
        // Não é erro bloqueante: o aparelho entra com alerta "sem preço".
        // Registra como aviso na lista de erros com campo dedicado.
        errors.push({
          row: rowNum,
          field: "model",
          message: `Modelo "${brand} ${model} ${storageGb}GB" fora da tabela de preços — entrará com alerta "sem preço".`,
        });
      }
    }

    if (!valid) return;
    seen.add(imei);
    devices.push({
      imei,
      brand,
      model,
      storageGb,
      acquiredYear,
      declaredGrade,
      accessories: (raw.accessories ?? "").trim() || undefined,
      mdmStatus: mdmRaw as CsvRowInput["mdmStatus"],
      assetTag: (raw.asset_tag ?? "").trim() || undefined,
      costCenter: (raw.cost_center ?? "").trim() || undefined,
    });
  });

  return { devices, errors, totalRows: rows.length };
}

/** Gera o conteúdo do modelo CSV para download. */
export function lotCsvTemplate(): string {
  return [
    "imei,brand,model,storage_gb,acquired_year,declared_grade,accessories,mdm_status,asset_tag,cost_center",
    "490154203237518,Apple,iPhone 13,128,2022,G2,carregador;cabo,unlocked,AT-001,TI",
    "356938035643809,Samsung,Galaxy A54,128,2023,G3,,unknown,,",
    "",
  ].join("\n");
}

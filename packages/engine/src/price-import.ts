// Importação de preços reais com proveniência.
//
// Regra do projeto: preço real só entra com fonte, data de coleta, coletor
// e revisão registrados por registro. Sem isso, o registro é rejeitado —
// nunca "completado" com chute. A base gerada só nasce `verified: true`
// quando TODOS os registros estão aprovados por um revisor identificado.
//
// Formato de entrada: CSV com uma linha por (modelo, capacidade, grade).
// Ver data/prices-collection.template.csv e docs/price-data.md.
import { z } from "zod";
import type { Grade } from "@desengaveta/spec";

export const REVIEW_STATUSES = [
  "draft",
  "in_review",
  "approved",
  "rejected",
] as const;
export type ReviewStatus = (typeof REVIEW_STATUSES)[number];

export const priceRecordSchema = z.object({
  brand: z.string().trim().min(1, "brand é obrigatório"),
  model: z.string().trim().min(1, "model é obrigatório"),
  storage_gb: z.number().int().positive("storage_gb deve ser positivo"),
  grade: z.enum(["G1", "G2", "G3", "G4", "G5"]),
  resale_expected_brl: z
    .number()
    .positive("resale_expected_brl deve ser maior que zero"),
  // Proveniência: obrigatória para preço real.
  source: z
    .string()
    .trim()
    .min(3, "source é obrigatório (de onde veio o preço)")
    .refine((s) => s.toLowerCase() !== "sample", {
      message: "source 'sample' é valor de exemplo, não preço real",
    }),
  collected_at: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2}$/, "collected_at deve ser AAAA-MM-DD"),
  collected_by: z.string().trim().min(1, "collected_by é obrigatório"),
  review_status: z.enum(REVIEW_STATUSES),
  reviewed_by: z.string().trim().optional().default(""),
  notes: z.string().trim().optional().default(""),
});

export type PriceRecord = z.infer<typeof priceRecordSchema>;

export interface PriceImportError {
  line: number;
  message: string;
}

export interface ImportedPriceTable {
  version: string;
  source: string;
  verified: boolean;
  currency: "BRL";
  notes: string;
  models: {
    brand: string;
    model: string;
    storage_gb: number;
    resale_expected_brl: Record<Grade, number>;
  }[];
  provenance: PriceRecord[];
}

export type PriceImportResult =
  | { ok: true; table: ImportedPriceTable }
  | { ok: false; errors: PriceImportError[] };

const GRADES: Grade[] = ["G1", "G2", "G3", "G4", "G5"];
export const PRICE_CSV_COLUMNS = [
  "brand",
  "model",
  "storage_gb",
  "grade",
  "resale_expected_brl",
  "source",
  "collected_at",
  "collected_by",
  "review_status",
  "reviewed_by",
  "notes",
] as const;

/** Parser CSV mínimo (aspas, vírgula dentro de aspas, CRLF). */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field);
      field = "";
    } else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field);
      field = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else {
      field += ch;
    }
  }
  row.push(field);
  if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

function isValidDate(iso: string, today: Date): boolean {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return false;
  if (d.toISOString().slice(0, 10) !== iso) return false;
  // Coleta no futuro é erro de digitação, não dado.
  return d.getTime() <= today.getTime();
}

/**
 * Valida o CSV de coleta e gera a tabela no formato que o motor consome.
 * Rejeita (sem gerar arquivo) qualquer registro sem fonte/data/coletor,
 * grade faltando, duplicidade, preço não monotônico (G1 >= ... >= G5)
 * ou aprovado sem revisor.
 */
export function importPricesCsv(
  csvText: string,
  opts: { version?: string; today?: Date } = {},
): PriceImportResult {
  const today = opts.today ?? new Date();
  const rows = parseCsv(csvText);
  if (rows.length < 2) {
    return {
      ok: false,
      errors: [{ line: 1, message: "CSV vazio ou só com cabeçalho" }],
    };
  }
  const header = rows[0]!.map((h) => h.trim());
  const missing = PRICE_CSV_COLUMNS.filter((c) => !header.includes(c));
  if (missing.length > 0) {
    return {
      ok: false,
      errors: [
        { line: 1, message: `Colunas faltando: ${missing.join(", ")}` },
      ],
    };
  }
  const idx = Object.fromEntries(header.map((h, i) => [h, i]));
  const errors: PriceImportError[] = [];
  const records: PriceRecord[] = [];
  const seen = new Set<string>();

  rows.slice(1).forEach((cells, i) => {
    const line = i + 2;
    const get = (col: string) => (cells[idx[col]!] ?? "").trim();
    const parsed = priceRecordSchema.safeParse({
      brand: get("brand"),
      model: get("model"),
      storage_gb: Number(get("storage_gb")),
      grade: get("grade").toUpperCase(),
      resale_expected_brl: Number(
        get("resale_expected_brl").includes(",")
          ? get("resale_expected_brl").replace(/\./g, "").replace(",", ".")
          : get("resale_expected_brl"),
      ),
      source: get("source"),
      collected_at: get("collected_at"),
      collected_by: get("collected_by"),
      review_status: get("review_status").toLowerCase(),
      reviewed_by: get("reviewed_by"),
      notes: get("notes"),
    });
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        errors.push({ line, message: `${issue.path.join(".")}: ${issue.message}` });
      }
      return;
    }
    const rec = parsed.data;
    if (!isValidDate(rec.collected_at, today)) {
      errors.push({
        line,
        message: `collected_at inválido ou no futuro: ${rec.collected_at}`,
      });
      return;
    }
    if (rec.review_status === "approved" && !rec.reviewed_by) {
      errors.push({
        line,
        message: "registro approved exige reviewed_by (quem revisou)",
      });
      return;
    }
    if (rec.review_status === "rejected") {
      errors.push({
        line,
        message: "registro rejected não entra na base; remova a linha",
      });
      return;
    }
    const key = `${rec.brand}|${rec.model}|${rec.storage_gb}|${rec.grade}`.toLowerCase();
    if (seen.has(key)) {
      errors.push({ line, message: `duplicado: ${key}` });
      return;
    }
    seen.add(key);
    records.push(rec);
  });

  if (errors.length > 0) return { ok: false, errors };
  if (records.length === 0) {
    return { ok: false, errors: [{ line: 1, message: "nenhum registro válido" }] };
  }

  // Agrupa por modelo e exige as 5 grades, monotônicas.
  const byModel = new Map<string, PriceRecord[]>();
  for (const rec of records) {
    const key = `${rec.brand}|${rec.model}|${rec.storage_gb}`;
    byModel.set(key, [...(byModel.get(key) ?? []), rec]);
  }
  const models: ImportedPriceTable["models"] = [];
  for (const [key, recs] of byModel) {
    const grades = new Map(recs.map((r) => [r.grade, r.resale_expected_brl]));
    const missingGrades = GRADES.filter((g) => !grades.has(g));
    if (missingGrades.length > 0) {
      errors.push({
        line: 0,
        message: `${key}: grades faltando (${missingGrades.join(", ")}). Colete as 5 ou remova o modelo.`,
      });
      continue;
    }
    const values = GRADES.map((g) => grades.get(g)!);
    for (let i = 1; i < values.length; i++) {
      if (values[i]! > values[i - 1]!) {
        errors.push({
          line: 0,
          message: `${key}: preço não monotônico (${GRADES[i]} > ${GRADES[i - 1]}). Estado pior não pode valer mais.`,
        });
      }
    }
    const [brand = "", model = "", storage = "0"] = key.split("|");
    models.push({
      brand,
      model,
      storage_gb: Number(storage),
      resale_expected_brl: Object.fromEntries(
        GRADES.map((g) => [g, grades.get(g)!]),
      ) as Record<Grade, number>,
    });
  }
  if (errors.length > 0) return { ok: false, errors };

  const allApproved = records.every(
    (r) => r.review_status === "approved" && r.reviewed_by,
  );
  const sources = [...new Set(records.map((r) => r.source))];
  return {
    ok: true,
    table: {
      version: opts.version ?? "1.0.0",
      source: sources.join("; "),
      // A flag de verificado só nasce ligada com base 100% revisada.
      verified: allApproved,
      currency: "BRL",
      notes: allApproved
        ? "Base de preços reais revisada. Proveniência por registro em `provenance`."
        : "Base com registros ainda não aprovados: verified=false. A interface deve continuar exibindo 'valores de exemplo' até a revisão completa.",
      models: models.sort((a, b) =>
        `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`),
      ),
      provenance: records,
    },
  };
}

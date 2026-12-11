import { z } from "zod";
import {
  GRADE_ORDER,
  GRADING_AREAS,
  gradeForOption,
  gradeFromOrder,
  type Grade,
  type GradingArea,
} from "@desengaveta/spec";

/** Re-exportado para os consumidores do motor (ex.: `scripts/demo.ts`). */
export type { Grade } from "@desengaveta/spec";

// Nota: `loadSampleData` NÃO é re-exportado aqui de propósito — ele lê
// `data/` com `fs` + `new URL(...)`, o que o bundler do Next.js não
// consegue resolver. Quem precisa dele (scripts/demo.ts, testes) importa
// direto do subpath `@desengaveta/engine/sample-data`.

// ---------------------------------------------------------------------------
// Tipos
// ---------------------------------------------------------------------------

export const gradeSchema = z.enum(["G1", "G2", "G3", "G4", "G5"]);

const gradeRecordSchema = z.object({
  G1: z.number().nonnegative(),
  G2: z.number().nonnegative(),
  G3: z.number().nonnegative(),
  G4: z.number().nonnegative(),
  G5: z.number().nonnegative(),
});

export const priceEntrySchema = z
  .object({
    brand: z.string().min(1),
    model: z.string().min(1),
    storage_gb: z.number().int().positive(),
    resale_expected_brl: gradeRecordSchema,
  })
  .strict();

export const priceTableSchema = z
  .object({
    version: z.string(),
    source: z.string(),
    // Proveniência por registro (fonte, data, coletor, revisão) quando a
    // base vem de coleta real — ver price-import.ts. Opcional para a base
    // de exemplo continuar válida.
    provenance: z.array(z.record(z.unknown())).optional(),
    verified: z.boolean(),
    currency: z.literal("BRL"),
    notes: z.string().optional(),
    models: z.array(priceEntrySchema).min(1),
  });

export const pricingConfigSchema = z
  .object({
    version: z.string(),
    gradeFactors: gradeRecordSchema,
    depreciationPerYear: z.number().min(0).max(1),
    costs: z
      .object({
        logistics: z.number().nonnegative(),
        warrantyRate: z.number().min(0).max(1),
        taxRate: z.number().min(0).max(1),
        marginRate: z.number().min(0).max(1),
      })
      .strict(),
    repairCostByDefect: z
      .object({
        screen_cracked: z.number().nonnegative(),
        battery_degraded: z.number().nonnegative(),
        camera_fault: z.number().nonnegative(),
        liquid_damage: z.number().nonnegative(),
        replaced_parts: z.number().nonnegative(),
        functional_fault: z.number().nonnegative(),
      })
      .strict(),
    bandWidth: z.number().min(0).max(1),
    floorBrl: z.number().nonnegative(),
    platformCommissionRate: z.number().min(0).max(1),
    retentionDays: z.number().int().positive(),
    notes: z.string().optional(),
  });

export type PriceEntry = z.infer<typeof priceEntrySchema>;
export type PriceTable = z.infer<typeof priceTableSchema>;
export type PricingConfig = z.infer<typeof pricingConfigSchema>;
export type DefectKind = keyof PricingConfig["repairCostByDefect"];

export const quoteInputSchema = z
  .object({
    brand: z.string().min(1),
    model: z.string().min(1),
    storageGb: z.number().int().positive(),
    acquiredYear: z.number().int().min(2010).max(2100).optional(),
    /** Ano de referência da depreciação (padrão: ano corrente). Existe para determinismo em testes. */
    asOfYear: z.number().int().min(2010).max(2100).optional(),
    answers: z.record(z.union([z.string(), z.number(), z.boolean()])),
    declaredGrade: gradeSchema.optional(),
  })
  .strict();

export type QuoteInput = z.infer<typeof quoteInputSchema>;

export interface QuoteBreakdown {
  resaleExpected: number;
  logistics: number;
  expectedRepair: number;
  warranty: number;
  taxes: number;
  margin: number;
  offered: number;
}

export interface QuoteResult {
  min: number;
  expected: number;
  max: number;
  currency: "BRL";
  grade: Grade;
  breakdown: QuoteBreakdown;
  assumptions: string[];
  verified: boolean;
  configVersion?: string;
  priceTableVersion?: string;
}

/** Erro tipado: o modelo não existe na tabela de preços. */
export class ModelWithoutPriceError extends Error {
  readonly code = "MODEL_WITHOUT_PRICE" as const;
  constructor(
    readonly brand: string,
    readonly model: string,
    readonly storageGb: number,
  ) {
    super(`Modelo sem preço na tabela: ${brand} ${model} ${storageGb}GB`);
    this.name = "ModelWithoutPriceError";
  }
}

// ---------------------------------------------------------------------------
// Respostas -> grade
// ---------------------------------------------------------------------------

/** Chaves de resposta reconhecidas pelo motor (uma por área + saúde da bateria). */
export const ANSWER_KEYS = [...GRADING_AREAS, "batteryHealth"] as const;

const GENERIC_VALUE_GRADE: Record<string, Grade> = {
  perfect: "G1",
  like_new: "G1",
  excellent: "G1",
  new: "G1",
  good: "G2",
  light: "G2",
  fair: "G3",
  average: "G3",
  poor: "G4",
  bad: "G4",
  broken: "G5",
  damaged: "G5",
  not_working: "G5",
  locked: "G5",
};

/**
 * Grade de um valor de resposta para uma área. Retorna `undefined` quando o
 * valor não é reconhecido (a área é ignorada na derivação da grade).
 */
export function gradeForAreaValue(area: string, value: string | number | boolean): Grade | undefined {
  if (typeof value === "number") {
    // Saúde da bateria em % (chave batteryHealth ou battery numérica).
    if (area === "batteryHealth" || area === "battery") {
      if (value >= 90) return "G1";
      if (value >= 80) return "G2";
      if (value >= 70) return "G3";
      if (value >= 50) return "G4";
      return "G5";
    }
    return undefined;
  }
  if (typeof value === "boolean") {
    if (!value) return "G1";
    if (area === "liquidDamage" || area === "locks") return "G5";
    if (area === "replacedParts") return "G3";
    return "G4";
  }
  if ((GRADING_AREAS as readonly string[]).includes(area)) {
    const fromCriteria = gradeForOption(area as GradingArea, value);
    if (fromCriteria) return fromCriteria;
  }
  return GENERIC_VALUE_GRADE[value];
}

/**
 * Grade do aparelho a partir das respostas. A pior área domina.
 * Sem respostas reconhecidas, assume G3 (meio da escala).
 */
export function gradeFromAnswers(answers: Record<string, string | number | boolean>): Grade {
  let worst = 0;
  for (const [key, value] of Object.entries(answers)) {
    const grade = gradeForAreaValue(key, value);
    if (grade) worst = Math.max(worst, GRADE_ORDER[grade]);
  }
  return gradeFromOrder(worst === 0 ? 3 : worst);
}

// ---------------------------------------------------------------------------
// Defeitos -> custo esperado de reparo
// ---------------------------------------------------------------------------

const DEFECT_VALUE_SETS: Record<DefectKind, { area: string; values: string[] }> = {
  screen_cracked: { area: "screen", values: ["cracked", "broken"] },
  battery_degraded: { area: "battery", values: ["degraded", "swollen_or_dead"] },
  camera_fault: { area: "cameras", values: ["minor_fault", "major_fault", "not_working"] },
  liquid_damage: { area: "liquidDamage", values: ["suspected", "confirmed"] },
  replaced_parts: { area: "replacedParts", values: ["battery_only", "one_part", "multiple_parts", "unknown"] },
  functional_fault: { area: "functional", values: ["minor_fault", "one_feature_fault", "multiple_faults", "not_working"] },
};

/** Defeitos detectados nas respostas, com o custo de reparo de cada um. */
export function detectDefects(
  answers: Record<string, string | number | boolean>,
  config: PricingConfig,
): { defect: DefectKind; costBrl: number }[] {
  const found: { defect: DefectKind; costBrl: number }[] = [];
  for (const [defect, { area, values }] of Object.entries(DEFECT_VALUE_SETS) as [
    DefectKind,
    { area: string; values: string[] },
  ][]) {
    const raw = answers[area];
    const hit =
      (typeof raw === "string" && values.includes(raw)) ||
      (typeof raw === "boolean" && raw === true && (defect === "liquid_damage" || defect === "replaced_parts" || defect === "functional_fault"));
    if (hit) found.push({ defect, costBrl: config.repairCostByDefect[defect] });
  }
  // Saúde da bateria numérica abaixo de 70% conta como bateria degradada.
  const health = answers["batteryHealth"];
  if (
    typeof health === "number" &&
    health < 70 &&
    !found.some((f) => f.defect === "battery_degraded")
  ) {
    found.push({ defect: "battery_degraded", costBrl: config.repairCostByDefect["battery_degraded"] });
  }
  return found;
}

// ---------------------------------------------------------------------------
// Cotação
// ---------------------------------------------------------------------------

function roundBrl(value: number): number {
  return Math.round(value * 100) / 100;
}

function findPriceEntry(prices: PriceTable, input: QuoteInput): PriceEntry {
  const entry = prices.models.find(
    (m) =>
      m.brand.trim().toLowerCase() === input.brand.trim().toLowerCase() &&
      m.model.trim().toLowerCase() === input.model.trim().toLowerCase() &&
      m.storage_gb === input.storageGb,
  );
  if (!entry) throw new ModelWithoutPriceError(input.brand, input.model, input.storageGb);
  return entry;
}

/**
 * Cotação pura e determinística.
 *
 * offered = resale − logística − reparo esperado − garantia − impostos − margem,
 * com piso mínimo (`floorBrl`). A faixa é `expected × (1 ± bandWidth)`.
 * Nenhum preço ou percentual vive aqui: tudo vem de `prices` e `config`.
 */
export function quote(input: QuoteInput, prices: PriceTable, config: PricingConfig): QuoteResult {
  const parsed = quoteInputSchema.parse(input);
  const entry = findPriceEntry(prices, parsed);
  const grade = gradeFromAnswers(parsed.answers);

  const asOfYear = parsed.asOfYear ?? new Date().getFullYear();
  const age = parsed.acquiredYear === undefined ? 0 : Math.max(0, asOfYear - parsed.acquiredYear);
  const base = entry.resale_expected_brl[grade];
  const resaleExpected = roundBrl(base * Math.pow(1 - config.depreciationPerYear, age));

  const defects = detectDefects(parsed.answers, config);
  const expectedRepair = roundBrl(defects.reduce((sum, d) => sum + d.costBrl, 0));
  const logistics = config.costs.logistics;
  const warranty = roundBrl(resaleExpected * config.costs.warrantyRate);
  const taxes = roundBrl(resaleExpected * config.costs.taxRate);
  const margin = roundBrl(resaleExpected * config.costs.marginRate);
  const offered = Math.max(
    config.floorBrl,
    roundBrl(resaleExpected - logistics - expectedRepair - warranty - taxes - margin),
  );

  const assumptions: string[] = [
    `Grade ${grade} (${grade === "G1" ? "como novo" : grade === "G5" ? "para peças" : "intermediária"}) derivada das respostas; a pior área domina.`,
    age > 0
      ? `Depreciação de ${(config.depreciationPerYear * 100).toFixed(0)}% ao ano aplicada por ${age} ano(s) desde ${parsed.acquiredYear}.`
      : "Sem depreciação por idade (ano de aquisição não informado ou aparelho do ano corrente).",
  ];
  if (defects.length > 0) {
    assumptions.push(`Reparo esperado inclui: ${defects.map((d) => d.defect).join(", ")}.`);
  }
  if (!prices.verified) {
    assumptions.push("Tabela de preços de EXEMPLO (não verificada) — valores de simulação, não de mercado.");
  }

  return {
    min: roundBrl(offered * (1 - config.bandWidth)),
    expected: offered,
    max: roundBrl(offered * (1 + config.bandWidth)),
    currency: "BRL",
    grade,
    breakdown: { resaleExpected, logistics, expectedRepair, warranty, taxes, margin, offered },
    assumptions,
    verified: prices.verified,
    configVersion: config.version,
    priceTableVersion: prices.version,
  };
}

// ---------------------------------------------------------------------------
// Declarado x constatado
// ---------------------------------------------------------------------------

const AREA_DEFECT: Partial<Record<GradingArea, DefectKind>> = {
  screen: "screen_cracked",
  battery: "battery_degraded",
  cameras: "camera_fault",
  liquidDamage: "liquid_damage",
  replacedParts: "replaced_parts",
  functional: "functional_fault",
};

export interface CriterionDiff {
  criterion: string;
  declared: string | undefined;
  inspected: string | undefined;
  declaredGrade: Grade | undefined;
  inspectedGrade: Grade | undefined;
  deltaBrl: number;
  reason: string;
}

export interface DeclaredVsInspectedDiff {
  perCriterion: CriterionDiff[];
  /** Alias de `perCriterion`, para consumidores que esperam o campo `diffs`. */
  diffs: CriterionDiff[];
  totalDiscount: number;
}

/**
 * Compara declarado x constatado critério a critério. Só há desconto quando o
 * constatado é pior que o declarado; o valor vem da tabela de reparo da
 * configuração. Critérios sem desconto tabelado geram delta R$ 0 com motivo.
 * Sem `config`, a comparação de grades continua valendo, mas o desconto é
 * R$ 0 (não há tabela de reparo para precificar) — o motivo registra isso.
 */
export function diffDeclaredVsInspected(
  declared: Record<string, string>,
  inspected: Record<string, string>,
  config?: PricingConfig,
): DeclaredVsInspectedDiff {
  const perCriterion: CriterionDiff[] = [];
  const keys = new Set([...Object.keys(declared), ...Object.keys(inspected)]);
  for (const criterion of [...keys].sort()) {
    const declaredValue = declared[criterion];
    const inspectedValue = inspected[criterion];
    if (declaredValue === undefined || inspectedValue === undefined) continue;
    const declaredGrade = gradeForAreaValue(criterion, declaredValue);
    const inspectedGrade = gradeForAreaValue(criterion, inspectedValue);
    if (!declaredGrade || !inspectedGrade) continue;
    const worse = GRADE_ORDER[inspectedGrade] > GRADE_ORDER[declaredGrade];
    const defect = AREA_DEFECT[criterion as GradingArea];
    const deltaBrl = worse && defect && config ? config.repairCostByDefect[defect] : 0;
    perCriterion.push({
      criterion,
      declared: declaredValue,
      inspected: inspectedValue,
      declaredGrade,
      inspectedGrade,
      deltaBrl,
      reason: !worse
        ? "Constatado igual ou melhor que o declarado — sem desconto."
        : !config
          ? `Constatado pior que o declarado (${declaredGrade} → ${inspectedGrade}); sem configuração de precificação, desconto não calculado.`
          : defect
            ? `Constatado pior que o declarado (${declaredGrade} → ${inspectedGrade}); desconto tabelado de reparo.`
            : `Constatado pior que o declarado (${declaredGrade} → ${inspectedGrade}), sem desconto tabelado para este critério.`,
    });
  }
  return {
    perCriterion,
    diffs: perCriterion,
    totalDiscount: perCriterion.reduce((sum, c) => sum + c.deltaBrl, 0),
  };
}

// ---------------------------------------------------------------------------
// Preço travado
// ---------------------------------------------------------------------------

export interface PriceLockResult {
  finalPrice: number;
  locked: boolean;
  reason: string;
}

/**
 * Regra do preço travado:
 * - constatado igual ou melhor que o declarado → preço TRAVADO no valor
 *   pré-aceito (nunca reduz);
 * - constatado pior → vale o preço da cotação da vistoria, nunca abaixo do
 *   piso e nunca acima do pré-aceito.
 */
export function applyPriceLock(
  preAccepted: number,
  inspectedQuote: QuoteResult,
  declaredGrade: Grade,
  inspectedGrade: Grade,
  config: PricingConfig,
): PriceLockResult {
  if (GRADE_ORDER[inspectedGrade] <= GRADE_ORDER[declaredGrade]) {
    return {
      finalPrice: roundBrl(preAccepted),
      locked: true,
      reason: `Aparelho chegou como descrito ou melhor (${declaredGrade} → ${inspectedGrade}): preço travado em R$ ${roundBrl(preAccepted).toFixed(2)}.`,
    };
  }
  const finalPrice = Math.max(config.floorBrl, Math.min(inspectedQuote.expected, preAccepted));
  return {
    finalPrice: roundBrl(finalPrice),
    locked: false,
    reason:
      finalPrice <= config.floorBrl
        ? `Aparelho pior que o declarado (${declaredGrade} → ${inspectedGrade}); valor ajustado até o piso de R$ ${config.floorBrl.toFixed(2)}.`
        : `Aparelho pior que o declarado (${declaredGrade} → ${inspectedGrade}); valor ajustado para R$ ${roundBrl(finalPrice).toFixed(2)}.`,
  };
}

/** Valida e tipa uma tabela de preços carregada de JSON. */
export function parsePriceTable(data: unknown): PriceTable {
  return priceTableSchema.parse(data);
}

/** Valida e tipa uma configuração de precificação carregada de JSON. */
export function parsePricingConfig(data: unknown): PricingConfig {
  return pricingConfigSchema.parse(data);
}

export {
  importPricesCsv,
  parseCsv,
  priceRecordSchema,
  PRICE_CSV_COLUMNS,
  REVIEW_STATUSES,
  type ImportedPriceTable,
  type PriceImportError,
  type PriceImportResult,
  type PriceRecord,
  type ReviewStatus,
} from "./price-import.js";

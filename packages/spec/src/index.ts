import { z } from "zod";
import deviceJsonSchema from "./schemas/device.json";
import gradingCriteriaJsonSchema from "./schemas/grading-criteria.json";
import inspectionReportJsonSchema from "./schemas/inspection-report.json";
import lotJsonSchema from "./schemas/lot.json";
import quoteJsonSchema from "./schemas/quote.json";

/** Versão corrente da Aferi Spec. */
export const SPEC_VERSION = "0.1.0" as const;

/** JSON Schemas versionados (draft 2020-12). */
export {
  deviceJsonSchema,
  gradingCriteriaJsonSchema,
  inspectionReportJsonSchema,
  lotJsonSchema,
  quoteJsonSchema,
};

export const GRADE_VALUES = ["G1", "G2", "G3", "G4", "G5"] as const;
export type Grade = (typeof GRADE_VALUES)[number];

/** Ordem numérica da grade: G1 (melhor) = 1 ... G5 (pior) = 5. */
export const GRADE_ORDER: Record<Grade, number> = { G1: 1, G2: 2, G3: 3, G4: 4, G5: 5 };

export function gradeFromOrder(n: number): Grade {
  if (n <= 1) return "G1";
  if (n === 2) return "G2";
  if (n === 3) return "G3";
  if (n === 4) return "G4";
  return "G5";
}

/** Rótulos em pt-BR da escala de 5 grades. */
export const GRADES: Record<Grade, { label: string; description: string }> = {
  G1: { label: "Como novo", description: "Sem sinais visíveis de uso; tudo funciona como novo." },
  G2: { label: "Muito bom", description: "Marcas leves de uso, visíveis só de perto; tudo funciona." },
  G3: { label: "Bom", description: "Marcas visíveis de uso; funciona bem, com pequenos defeitos cosméticos." },
  G4: { label: "Regular", description: "Desgaste evidente ou um defeito funcional relevante; ainda utilizável." },
  G5: { label: "Para peças", description: "Dano grave, falha importante ou bloqueio; valor residual de peças/reciclagem." },
};

export const GRADING_AREAS = [
  "screen",
  "body",
  "edges",
  "cameras",
  "battery",
  "functional",
  "accessories",
  "locks",
  "imei",
  "replacedParts",
  "liquidDamage",
] as const;
export type GradingArea = (typeof GRADING_AREAS)[number];

export interface GradeOption {
  value: string;
  label: string;
  grade: Grade;
  description?: string;
}

/**
 * Critérios objetivos por área. Cada opção é verificável por foto ou teste
 * funcional e mapeia para uma grade. A grade do aparelho é a pior grade entre
 * as áreas avaliadas (a pior área domina).
 */
export const GRADING_CRITERIA: Record<GradingArea, { label: string; options: GradeOption[] }> = {
  screen: {
    label: "Tela",
    options: [
      { value: "perfect", label: "Perfeita", grade: "G1", description: "Sem riscos ou manchas; toque e imagem perfeitos." },
      { value: "light_scratches", label: "Riscos leves", grade: "G2", description: "Riscos finos visíveis só sob luz direta." },
      { value: "visible_scratches", label: "Riscos visíveis", grade: "G3", description: "Riscos visíveis a olho nu, sem trinca." },
      { value: "cracked", label: "Trincada", grade: "G4", description: "Trinca no vidro, mas toque e imagem funcionam." },
      { value: "broken", label: "Quebrada / sem imagem", grade: "G5", description: "Tela quebrada, sem toque ou sem imagem." },
    ],
  },
  body: {
    label: "Traseira / carcaça",
    options: [
      { value: "perfect", label: "Perfeita", grade: "G1" },
      { value: "light_marks", label: "Marcas leves", grade: "G2" },
      { value: "visible_marks", label: "Marcas visíveis", grade: "G3" },
      { value: "dents", label: "Amassados", grade: "G4" },
      { value: "damaged", label: "Danificada", grade: "G5", description: "Traseira quebrada, torta ou com partes soltas." },
    ],
  },
  edges: {
    label: "Bordas / laterais",
    options: [
      { value: "perfect", label: "Perfeitas", grade: "G1" },
      { value: "light_marks", label: "Marcas leves", grade: "G2" },
      { value: "visible_marks", label: "Marcas visíveis", grade: "G3" },
      { value: "dents", label: "Amassados", grade: "G4" },
      { value: "damaged", label: "Danificadas", grade: "G5" },
    ],
  },
  cameras: {
    label: "Câmeras",
    options: [
      { value: "perfect", label: "Perfeitas", grade: "G1" },
      { value: "light_marks", label: "Lente com marcas leves", grade: "G2" },
      { value: "minor_fault", label: "Falha leve", grade: "G3", description: "Foto com mancha leve ou foco lento em uma câmera." },
      { value: "major_fault", label: "Falha relevante", grade: "G4", description: "Uma câmera não foca ou foto com defeito evidente." },
      { value: "not_working", label: "Não funciona", grade: "G5" },
    ],
  },
  battery: {
    label: "Bateria",
    options: [
      { value: "excellent", label: "Excelente (saúde ≥ 90%)", grade: "G1" },
      { value: "good", label: "Boa (saúde 80–89%)", grade: "G2" },
      { value: "fair", label: "Razoável (saúde 70–79%)", grade: "G3" },
      { value: "degraded", label: "Degradada (saúde < 70%)", grade: "G4" },
      { value: "swollen_or_dead", label: "Inchada ou não segura carga", grade: "G5" },
    ],
  },
  functional: {
    label: "Funcionalidades",
    options: [
      { value: "all_working", label: "Tudo funciona", grade: "G1" },
      { value: "minor_fault", label: "Falha leve", grade: "G2", description: "Um recurso secundário falha (ex.: vibração fraca)." },
      { value: "one_feature_fault", label: "Um recurso falha", grade: "G3", description: "Ex.: alto-falante, microfone, Wi-Fi ou Bluetooth com falha." },
      { value: "multiple_faults", label: "Vários recursos falham", grade: "G4" },
      { value: "not_working", label: "Não liga / não funciona", grade: "G5" },
    ],
  },
  accessories: {
    label: "Acessórios",
    options: [
      { value: "complete", label: "Completos (caixa e carregador)", grade: "G1" },
      { value: "missing_box", label: "Sem caixa", grade: "G2" },
      { value: "missing_charger", label: "Sem carregador", grade: "G3" },
      { value: "missing_all", label: "Sem caixa e sem carregador", grade: "G4" },
      { value: "none", label: "Só o aparelho, sem nada", grade: "G5" },
    ],
  },
  locks: {
    label: "Bloqueios (conta / gestão)",
    options: [
      { value: "unlocked", label: "Desbloqueado", grade: "G1", description: "Sem conta vinculada e sem gestão corporativa." },
      { value: "signed_in", label: "Conta conectada", grade: "G3", description: "Conta do fabricante ainda conectada; precisa sair antes da coleta." },
      { value: "locked", label: "Bloqueado", grade: "G5", description: "Bloqueio de conta ou gestão corporativa ativo." },
    ],
  },
  imei: {
    label: "IMEI",
    options: [
      { value: "clean", label: "Regular", grade: "G1", description: "IMEI válido e sem restrição conhecida." },
      { value: "unknown", label: "Não verificado", grade: "G3" },
      { value: "blocked", label: "Com restrição", grade: "G5" },
    ],
  },
  replacedParts: {
    label: "Peças trocadas",
    options: [
      { value: "none", label: "Nenhuma", grade: "G1" },
      { value: "battery_only", label: "Só a bateria", grade: "G2" },
      { value: "one_part", label: "Uma peça (ex.: tela)", grade: "G3" },
      { value: "multiple_parts", label: "Várias peças", grade: "G4" },
      { value: "unknown", label: "Não informado / origem desconhecida", grade: "G5" },
    ],
  },
  liquidDamage: {
    label: "Dano por líquido",
    options: [
      { value: "none", label: "Nenhum", grade: "G1" },
      { value: "suspected", label: "Suspeita", grade: "G3", description: "Indicador de umidade alterado ou relato de contato com líquido." },
      { value: "confirmed", label: "Confirmado", grade: "G5", description: "Dano por líquido confirmado na vistoria." },
    ],
  },
};

/** Grade de uma opção de critério; `undefined` quando a opção não existe. */
export function gradeForOption(area: GradingArea, value: string): Grade | undefined {
  return GRADING_CRITERIA[area].options.find((o) => o.value === value)?.grade;
}

// ---------------------------------------------------------------------------
// Zod schemas (espelham os JSON Schemas em src/schemas/)
// ---------------------------------------------------------------------------

export const gradeSchema = z.enum(GRADE_VALUES);
export const gradingAreaSchema = z.enum(GRADING_AREAS);

export const deviceSchema = z
  .object({
    imei: z.string().regex(/^[0-9]{15}$/, "IMEI deve ter 15 dígitos").optional(),
    brand: z.string().min(1),
    model: z.string().min(1),
    storageGb: z.union([z.literal(32), z.literal(64), z.literal(128), z.literal(256), z.literal(512), z.literal(1024)]),
    acquiredYear: z.number().int().min(2010).max(2100).optional(),
    color: z.string().optional(),
    assetTag: z.string().optional(),
    costCenter: z.string().optional(),
    mdmStatus: z.enum(["unlocked", "locked", "unknown"]).optional(),
    accessories: z.array(z.string()).optional(),
    declaredGrade: gradeSchema.optional(),
  })
  .strict();

export const gradingCriteriaSchema = z
  .object({
    version: z.literal("0.1.0"),
    areas: z.array(
      z
        .object({
          area: gradingAreaSchema,
          label: z.string().min(1),
          options: z.array(
            z
              .object({
                value: z.string().min(1),
                label: z.string().min(1),
                grade: gradeSchema,
                description: z.string().optional(),
              })
              .strict(),
          ).min(2),
        })
        .strict(),
    ).min(1),
  })
  .strict();

export const inspectionReportSchema = z
  .object({
    id: z.string().min(1),
    deviceImei: z.string().regex(/^[0-9]{15}$/, "IMEI deve ter 15 dígitos"),
    lotId: z.string().optional(),
    inspectorName: z.string().min(1),
    inspectedAt: z.string().datetime(),
    areas: z.array(
      z
        .object({
          area: gradingAreaSchema,
          option: z.string().min(1),
          grade: gradeSchema,
          notes: z.string().optional(),
        })
        .strict(),
    ).min(1),
    functionalTests: z.array(
      z
        .object({
          test: z.string().min(1),
          passed: z.boolean(),
          notes: z.string().optional(),
        })
        .strict(),
    ).optional(),
    photos: z.array(
      z
        .object({
          url: z.string().url(),
          label: z.string().min(1),
        })
        .strict(),
    ).optional(),
    grade: gradeSchema,
    imeiMatchesDeclaration: z.boolean().optional(),
    locks: z.object({ icloud: z.boolean().optional(), google: z.boolean().optional(), mdm: z.boolean().optional() }).strict().optional(),
    replacedParts: z.boolean().optional(),
    liquidDamage: z.boolean().optional(),
    dataWiped: z.boolean(),
    dataWipedAt: z.string().datetime().optional(),
    contentHash: z.string().optional(),
    notes: z.string().optional(),
  })
  .strict();

export const quoteSchema = z
  .object({
    min: z.number().min(0),
    expected: z.number().min(0),
    max: z.number().min(0),
    currency: z.literal("BRL"),
    grade: gradeSchema,
    breakdown: z
      .object({
        resaleExpected: z.number().min(0),
        logistics: z.number().min(0),
        expectedRepair: z.number().min(0),
        warranty: z.number().min(0),
        taxes: z.number().min(0),
        margin: z.number().min(0),
        offered: z.number().min(0),
      })
      .strict(),
    assumptions: z.array(z.string()).optional(),
    verified: z.boolean(),
    configVersion: z.string().optional(),
    priceTableVersion: z.string().optional(),
  })
  .strict();

export const lotStatusSchema = z.enum([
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

export const lotSchema = z
  .object({
    id: z.string().min(1),
    orgId: z.string().min(1),
    status: lotStatusSchema,
    devices: z.array(deviceSchema),
    partnerOrgId: z.string().optional(),
    buyerOrgId: z.string().optional(),
    sealCode: z.string().optional(),
    volumeCount: z.number().int().min(0).optional(),
    createdAt: z.string().datetime().optional(),
    updatedAt: z.string().datetime().optional(),
  })
  .strict();

export type Device = z.infer<typeof deviceSchema>;
export type GradingCriteria = z.infer<typeof gradingCriteriaSchema>;
export type InspectionReport = z.infer<typeof inspectionReportSchema>;
export type Quote = z.infer<typeof quoteSchema>;
export type Lot = z.infer<typeof lotSchema>;
export type LotStatus = z.infer<typeof lotStatusSchema>;

// ---------------------------------------------------------------------------
// Validadores
// ---------------------------------------------------------------------------

export interface ValidationResult {
  ok: boolean;
  /** Alias de `ok`, para consumidores que esperam o campo `valid`. */
  valid: boolean;
  errors: string[];
}

function validateWith<T extends z.ZodTypeAny>(schema: T, value: unknown): ValidationResult {
  const result = schema.safeParse(value);
  if (result.success) return { ok: true, valid: true, errors: [] };
  return {
    ok: false,
    valid: false,
    errors: result.error.issues.map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`),
  };
}

export function validateDevice(value: unknown): ValidationResult {
  return validateWith(deviceSchema, value);
}

export function validateGradingCriteria(value: unknown): ValidationResult {
  return validateWith(gradingCriteriaSchema, value);
}

export function validateInspectionReport(value: unknown): ValidationResult {
  return validateWith(inspectionReportSchema, value);
}

export function validateQuote(value: unknown): ValidationResult {
  return validateWith(quoteSchema, value);
}

export function validateLot(value: unknown): ValidationResult {
  return validateWith(lotSchema, value);
}

/** Converte a tabela de critérios em um documento válido de GradingCriteria. */
export function gradingCriteriaDocument(): GradingCriteria {
  return {
    version: SPEC_VERSION,
    areas: GRADING_AREAS.map((area) => ({
      area,
      label: GRADING_CRITERIA[area].label,
      options: GRADING_CRITERIA[area].options.map((o) => ({
        value: o.value,
        label: o.label,
        grade: o.grade,
        ...(o.description ? { description: o.description } : {}),
      })),
    })),
  };
}

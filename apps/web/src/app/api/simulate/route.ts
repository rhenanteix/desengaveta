// GET /api/simulate — catálogo (categorias, marcas/modelos/cores, opções
// de grading da Spec, fatores) para o wizard em etapas.
// POST /api/simulate — motor completo: grading determinístico (T/C),
// conta aberta ancorada no mercado real (ML/Serper/cache 12h) e empresas
// que vendem o modelo. Zero checkout: tudo é transparência de preço.
import { z } from "zod";
import { GRADING_CRITERIA } from "@desengaveta/spec";
import { validateImeiLuhn } from "@desengaveta/integrations";
import { getDesengavetaIndex, modelKeyOf, runQuoteForDevice } from "@/lib/store";
import {
  findModel,
  isPricesVerified,
  listBrands,
  loadPrices,
  loadPricingConfig,
  type Grade,
} from "@/lib/prices";
import {
  analyzeImei,
  calculateGrading,
  calculateOpenValuation,
  type DeviceConditions,
} from "@/lib/grading";
import { getMarketOverview } from "@/lib/market";
import { err, ok, rateLimitGuard, readJsonBody } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const CATEGORIES = [
  { id: "smartphone", label: "Smartphone", active: true },
  { id: "notebook", label: "Notebook", active: false },
  { id: "smartwatch", label: "Smartwatch", active: false },
  { id: "tablet", label: "Tablet", active: false },
  { id: "console", label: "Console", active: false },
] as const;

const COLORS = ["Preto", "Branco", "Prata", "Dourado", "Azul", "Verde", "Roxo", "Vermelho"];

const GRADE_WORD: Record<Grade, string> = {
  G1: "excellent", G2: "good", G3: "fair", G4: "poor", G5: "broken",
};

const conditionsSchema = z.object({
  screen: z.string().optional(),
  body: z.string().optional(),
  edges: z.string().optional(),
  cameras: z.string().optional(),
  battery: z.string().optional(),
  batteryPct: z.number().int().min(0).max(100).optional(),
  functions: z.string().optional(),
  accessories: z.string().optional(),
  replacedParts: z.string().optional(),
  liquidDamage: z.string().optional(),
  imeiStatus: z.enum(["clean", "unknown", "blocked"]).optional(),
  locks: z
    .object({ icloud: z.boolean(), google: z.boolean(), mdm: z.boolean() })
    .optional(),
});

const simulateSchema = z.object({
  category: z.enum(["smartphone", "notebook", "smartwatch", "tablet", "console"]).default("smartphone"),
  brand: z.string().min(1),
  model: z.string().min(1),
  storageGb: z.number().int().positive(),
  color: z.string().optional(),
  imei: z.string().optional(),
  acquiredYear: z.number().int().min(2008).max(new Date().getFullYear()).optional(),
  declaredGrade: z.enum(["G1", "G2", "G3", "G4", "G5"]).optional(),
  conditions: conditionsSchema.optional(),
  answers: z.record(z.string(), z.string()).optional(),
});

function defaultConditions(): DeviceConditions {
  return {
    screen: "visible_scratches",
    body: "visible_marks",
    edges: "visible_marks",
    cameras: "minor_fault",
    battery: "fair",
    functions: "one_feature_fault",
    accessories: "missing_all",
    replacedParts: "unknown",
    liquidDamage: "none",
    imeiStatus: "unknown",
    locks: { icloud: false, google: false, mdm: false },
  };
}

function conditionsFromLegacyAnswers(answers: Record<string, string>): DeviceConditions {
  const c = defaultConditions();
  const map: Record<string, keyof DeviceConditions> = {
    screen: "screen", body: "body", edges: "edges", cameras: "cameras",
    battery: "battery", functions: "functions", accessories: "accessories",
    replacedParts: "replacedParts", liquid: "liquidDamage",
  };
  const wordToSpec: Record<string, string> = {
    excellent: "perfect", good: "light_scratches", fair: "visible_scratches",
    cracked: "cracked", broken: "broken", poor: "degraded",
  };
  for (const [ansKey, condKey] of Object.entries(map)) {
    const v = answers[ansKey];
    if (!v) continue;
    (c as unknown as Record<string, string>)[condKey] = wordToSpec[v] ?? v;
  }
  if (answers.battery === "poor") c.battery = "degraded";
  if (answers.battery === "broken") c.battery = "swollen_or_dead";
  c.functions = answers.functions === "all_ok" ? "all_working" : c.functions;
  c.accessories =
    answers.accessories === "complete" ? "complete"
    : answers.accessories === "charger_cable" ? "missing_box"
    : c.accessories;
  c.liquidDamage = answers.liquid === "damage" ? "confirmed" : answers.liquid === "light_no_damage" ? "suspected" : "none";
  c.replacedParts =
    answers.replacedParts === "original_parts" ? "none"
    : answers.replacedParts === "third_party_parts" ? "multiple_parts"
    : answers.replacedParts === "unknown" ? "unknown"
    : "none";
  const locksAns = answers.locks;
  if (locksAns && locksAns !== "none") {
    c.locks = { icloud: locksAns === "account_lock", google: locksAns === "account_lock", mdm: locksAns === "carrier_mdm_lock" };
  }
  return c;
}

export async function GET() {
  const prices = loadPrices();
  const config = loadPricingConfig();
  return ok({
    categories: CATEGORIES,
    brands: listBrands(prices),
    models: prices.models,
    colors: COLORS,
    gradingOptions: GRADING_CRITERIA,
    gradeFactors: config.gradeFactors,
    // Config completa para a prévia ao vivo do wizard rodar o mesmo
    // calculateOpenValuation no cliente (estimativa antes do raio-X).
    pricingConfig: config,
    verified: isPricesVerified(),
    source: prices.source,
  });
}

export async function POST(req: Request) {
  const limited = rateLimitGuard(req, 20);
  if (limited) return limited;
  const body = await readJsonBody<unknown>(req);
  const parsed = simulateSchema.safeParse(body);
  if (!parsed.success) {
    return err("Dados inválidos.", 422, parsed.error.flatten());
  }
  const data = parsed.data;
  if (data.category !== "smartphone") {
    return err("Esta categoria ainda não tem catálogo de preços — por enquanto simulamos smartphones.", 422);
  }

  const conditions: DeviceConditions = data.conditions
    ? { ...defaultConditions(), ...data.conditions, locks: data.conditions.locks ?? defaultConditions().locks }
    : data.answers
      ? conditionsFromLegacyAnswers(data.answers)
      : defaultConditions();

  const grading = calculateGrading(conditions);
  const config = loadPricingConfig();
  const entry = findModel(loadPrices(), data.brand, data.model, data.storageGb);
  const catalogBaseG1Cents = entry ? Math.round(entry.resale_expected_brl.G1 * 100) : null;

  const market = await getMarketOverview({
    brand: data.brand,
    model: data.model,
    storageGb: data.storageGb,
  }).catch(() => null);

  const valuation = calculateOpenValuation({
    marketStats: market?.stats ?? null,
    catalogBaseG1Cents,
    grading,
    conditions,
    config,
  });

  // Cotação legada do engine (compat): respostas derivadas dos grades.
  const legacyAnswers: Record<string, string> = {};
  for (const [area, condKey] of Object.entries({
    screen: "screen", body: "body", edges: "edges", cameras: "cameras",
    battery: "battery", functional: "functions",
  }) as [string, keyof DeviceConditions][]) {
    const g = grading.areaGrades[area as keyof typeof grading.areaGrades];
    if (g) legacyAnswers[condKey === "functions" ? "functions" : condKey] = GRADE_WORD[g];
  }
  legacyAnswers.locks = conditions.locks.mdm ? "carrier_mdm_lock"
    : conditions.locks.icloud || conditions.locks.google ? "account_lock" : "none";
  legacyAnswers.accessories = conditions.accessories === "complete" ? "complete"
    : conditions.accessories === "missing_box" ? "charger_cable" : "device_only";
  legacyAnswers.liquid = conditions.liquidDamage === "confirmed" ? "damage"
    : conditions.liquidDamage === "suspected" ? "light_no_damage" : "never";
  legacyAnswers.replacedParts = conditions.replacedParts === "none" ? "no"
    : conditions.replacedParts === "unknown" ? "unknown" : "third_party_parts";

  let quote: unknown = null;
  try {
    quote = runQuoteForDevice(
      {
        id: "simulator", lotId: "simulator", imei: "",
        brand: data.brand, model: data.model, storageGb: data.storageGb,
        acquiredYear: data.acquiredYear, declaredGrade: data.declaredGrade,
        mdmStatus: conditions.locks.mdm ? "locked" : "unknown",
        state: "PENDING",
      },
      legacyAnswers,
      data.declaredGrade,
    );
  } catch {
    quote = null;
  }

  const imeiInfo = data.imei
    ? {
        ...analyzeImei(data.imei),
        luhnValid: validateImeiLuhn(data.imei.replace(/\D/g, "")),
      }
    : null;

  const index = getDesengavetaIndex(
    modelKeyOf({ brand: data.brand, model: data.model, storageGb: data.storageGb }),
    grading.grade,
  );

  return ok({
    grading: {
      grade: grading.grade,
      technicalScore: grading.technicalScore,
      cosmeticScore: grading.cosmeticScore,
      reasons: grading.reasons,
      areaGrades: grading.areaGrades,
    },
    valuation,
    market: market
      ? {
          stats: market.stats,
          companies: market.companies,
          sources: market.sources,
          isStale: market.isStale,
          fromCache: market.fromCache,
          updatedAt: market.updatedAt,
          query: market.query,
        }
      : null,
    imei: imeiInfo,
    quote,
    comparison: {
      indexMedianCents: index?.medianCents ?? null,
      indexCount: index?.count ?? 0,
    },
  });
}

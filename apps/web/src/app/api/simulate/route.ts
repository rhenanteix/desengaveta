// GET /api/simulate — catálogo (marcas/modelos) da tabela de preços.
// POST /api/simulate — cotação via @desengaveta/engine.
import { z } from "zod";
import { getDesengavetaIndex, modelKeyOf, runQuoteForDevice } from "@/lib/store";
import {
  findModel,
  isPricesVerified,
  listBrands,
  loadPrices,
  type Grade,
} from "@/lib/prices";
import { err, ok, rateLimitGuard, readJsonBody } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const simulateSchema = z.object({
  brand: z.string().min(1),
  model: z.string().min(1),
  storageGb: z.number().int().positive(),
  acquiredYear: z.number().int().min(2008).max(new Date().getFullYear()).optional(),
  answers: z.record(z.string(), z.string()),
  declaredGrade: z.enum(["G1", "G2", "G3", "G4", "G5"]).optional(),
});

export async function GET() {
  const prices = loadPrices();
  return ok({
    brands: listBrands(prices),
    models: prices.models,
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
  const { brand, model, storageGb, acquiredYear, answers, declaredGrade } = parsed.data;
  try {
    const quote = runQuoteForDevice(
      {
        id: "simulator",
        lotId: "simulator",
        imei: "",
        brand,
        model,
        storageGb,
        acquiredYear,
        declaredGrade,
        mdmStatus: "unknown",
        state: "PENDING",
      },
      answers,
      declaredGrade,
    );
    // Comparativo transparente (M1): referência de mercado (classificados),
    // Índice Desengaveta (ledger de preços realmente pagos; null = em
    // formação) e oferta imediata B2B, com a fórmula aberta explicitada.
    const entry = findModel(loadPrices(), brand, model, storageGb);
    const grade = quote.grade as Grade;
    const resale = entry?.resale_expected_brl;
    const index = getDesengavetaIndex(
      modelKeyOf({ brand, model, storageGb }),
      grade,
    );
    const deductions =
      quote.breakdown.logistics +
      quote.breakdown.expectedRepair +
      quote.breakdown.warranty +
      quote.breakdown.taxes +
      quote.breakdown.margin;
    return ok({
      quote,
      comparison: {
        marketAvgCents: resale ? Math.round(resale[grade] * 100) : null,
        indexMedianCents: index?.medianCents ?? null,
        indexCount: index?.count ?? 0,
        immediateOfferCents: Math.round(quote.breakdown.offered * 100),
        baseG1Cents: resale ? Math.round(resale.G1 * 100) : null,
        gradeFactor:
          resale && resale.G1 > 0 ? Math.round((resale[grade] / resale.G1) * 10000) / 10000 : null,
        deductionsCents: Math.round(deductions * 100),
      },
    });
  } catch (e) {
    return err(
      e instanceof Error ? e.message : "Não foi possível cotar este aparelho.",
      422,
    );
  }
}

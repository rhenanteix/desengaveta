// GET /api/simulate — catálogo (marcas/modelos) da tabela de preços.
// POST /api/simulate — cotação via @desengaveta/engine.
import { z } from "zod";
import { runQuoteForDevice } from "@/lib/store";
import {
  isPricesVerified,
  listBrands,
  loadPrices,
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
    return ok({ quote });
  } catch (e) {
    return err(
      e instanceof Error ? e.message : "Não foi possível cotar este aparelho.",
      422,
    );
  }
}

// POST .../provenance/repairs — registra reparo feito no aparelho
// (entra no passaporte/timeline; transparência em vez de esconder).
import { z } from "zod";
import { err, ok, readJsonBody } from "@/lib/api-utils";
import { guardProvenanceDevice } from "@/lib/provenance-api";
import { addRepair } from "@/lib/store";

export const dynamic = "force-dynamic";

const schema = z.object({
  description: z.string().min(3).max(500),
  performedAt: z.string().max(40).optional(),
  performedByLabel: z.string().max(120).optional(),
  originalPart: z.boolean().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: { id: string; deviceId: string } },
) {
  const guard = guardProvenanceDevice(req, params.id, params.deviceId, { rateLimit: 30 });
  if ("response" in guard) return guard.response;
  const body = await readJsonBody<unknown>(req);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return err("Dados inválidos.", 422, parsed.error.flatten());
  try {
    return ok({ repair: addRepair(params.deviceId, parsed.data, guard.user) }, 201);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Não foi possível registrar.", 422);
  }
}

// POST /api/lots/[id]/collection — admin agenda a coleta
// (manual) com número de lacre/volume.
import { z } from "zod";
import { getLot, scheduleCollection } from "@/lib/store";
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const schema = z.object({
  scheduledAt: z.string().optional(),
  seal: z.string().max(80).optional(),
  volume: z.string().max(80).optional(),
});

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  const body = await readJsonBody<unknown>(req);
  const parsed = schema.safeParse(body ?? {});
  if (!parsed.success) return err("Dados inválidos.", 422);
  try {
    const updated = scheduleCollection(lot.id, auth.user, parsed.data);
    return ok({ lot: updated });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Transição inválida.", 409);
  }
}

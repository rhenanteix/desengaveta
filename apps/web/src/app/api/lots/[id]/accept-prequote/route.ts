// POST /api/lots/[id]/accept-prequote — empresa aceita ou recusa a
// pré-avaliação. Aceite registra o evento e trava o preço de referência.
import { z } from "zod";
import { canAccessLot, decidePrequote, getLot } from "@/lib/store";
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const schema = z.object({ accept: z.boolean() });

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, ["company", "admin"]);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  if (!canAccessLot(auth.user, lot)) return err("Sem permissão.", 403);
  const body = await readJsonBody<unknown>(req);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return err("Dados inválidos.", 422);
  try {
    const updated = decidePrequote(lot.id, auth.user, parsed.data.accept);
    return ok({ lot: updated, accepted: parsed.data.accept });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Transição inválida.", 409);
  }
}

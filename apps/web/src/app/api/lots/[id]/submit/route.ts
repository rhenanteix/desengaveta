// POST /api/lots/[id]/submit — DRAFT -> SUBMITTED.
import { canAccessLot, getLot, submitLot } from "@/lib/store";
import { err, ok, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, ["company", "admin"]);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  if (!canAccessLot(auth.user, lot)) return err("Sem permissão.", 403);
  try {
    const updated = submitLot(lot.id, auth.user);
    return ok({ lot: updated });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Transição inválida.", 409);
  }
}

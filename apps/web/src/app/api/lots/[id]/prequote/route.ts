// POST /api/lots/[id]/prequote — gera a pré-avaliação do lote
// (motor de cotação por aparelho) e move para PREQUOTED.
import { canAccessLot, computePrequote, getLot, markPrequoted } from "@/lib/store";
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
    const prequote = computePrequote(lot.id, auth.user);
    const updated = markPrequoted(lot.id, auth.user);
    return ok({ lot: updated, prequote });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Transição inválida.", 409);
  }
}

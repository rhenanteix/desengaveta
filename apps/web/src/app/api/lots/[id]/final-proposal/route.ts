// POST /api/lots/[id]/final-proposal — compara declarado x constatado,
// aplica a regra do preço travado e gera a proposta final.
import { canAccessLot, generateFinalProposal, getLot } from "@/lib/store";
import { err, ok, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, ["admin", "partner"]);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  if (!canAccessLot(auth.user, lot)) return err("Sem permissão.", 403);
  try {
    const proposal = generateFinalProposal(lot.id, auth.user);
    return ok({ proposal, lot: getLot(lot.id) });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Transição inválida.", 409);
  }
}

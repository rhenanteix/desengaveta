// POST /api/lots/[id]/decide — empresa aceita ou recusa a proposta final
// por aparelho ou em bloco. Recusa gera pedido de devolução.
import { z } from "zod";
import { canAccessLot, decideProposal, getLot, getProposal } from "@/lib/store";
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const schema = z.object({
  deviceId: z.string().optional(),
  accept: z.boolean(),
});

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
    const proposal = decideProposal(lot.id, auth.user, parsed.data);
    return ok({ proposal, lot: getLot(lot.id) });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Decisão inválida.", 409);
  }
}

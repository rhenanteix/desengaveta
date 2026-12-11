// POST /api/lots/[id]/settle — admin registra o acerto (pagamento manual)
// com referência e data.
import { z } from "zod";
import { getLot, settleLot } from "@/lib/store";
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const schema = z.object({
  paymentRef: z.string().max(120).optional(),
  paidAt: z.string().optional(),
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
    const settlement = settleLot(lot.id, auth.user, parsed.data);
    return ok({ settlement, lot: getLot(lot.id) });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Acerto inválido.", 409);
  }
}

// POST /api/buyer/bids — envio de lance (sem pagamento automático).
import { z } from "zod";
import { createBid, getLot } from "@/lib/store";
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const schema = z.object({
  lotId: z.string().min(1),
  amount: z.number().positive().max(10_000_000),
  message: z.string().max(500).optional(),
});

export async function POST(req: Request) {
  const auth = requireAuth(req, ["buyer", "admin"]);
  if ("response" in auth) return auth.response;
  const body = await readJsonBody<unknown>(req);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return err("Dados inválidos.", 422, parsed.error.flatten());
  const lot = getLot(parsed.data.lotId);
  if (!lot) return err("Lote não encontrado.", 404);
  const bid = createBid(lot.id, auth.user, parsed.data.amount, parsed.data.message);
  return ok({ bid }, 201);
}

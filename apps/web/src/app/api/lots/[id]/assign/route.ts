// POST /api/lots/[id]/assign — admin atribui o lote a um parceiro técnico.
import { z } from "zod";
import { assignPartner, getLot } from "@/lib/store";
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const schema = z.object({ partnerOrgId: z.string().min(1) });

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  const body = await readJsonBody<unknown>(req);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return err("Dados inválidos.", 422);
  try {
    const updated = assignPartner(lot.id, auth.user, parsed.data.partnerOrgId);
    return ok({ lot: updated });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Atribuição inválida.", 409);
  }
}

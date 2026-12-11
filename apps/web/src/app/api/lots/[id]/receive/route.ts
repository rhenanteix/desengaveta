// POST /api/lots/[id]/receive — recebimento por aparelho com conferência
// de IMEI. Divergências viram pendência (cadeia de custódia).
import { z } from "zod";
import { getLot, receiveDevices } from "@/lib/store";
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const schema = z.object({
  items: z.array(
    z.object({
      deviceId: z.string().min(1),
      imeiRead: z.string().regex(/^\d{15}$/, "IMEI lido deve ter 15 dígitos."),
    }),
  ).min(1).max(500),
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
  const parsed = schema.safeParse(body);
  if (!parsed.success) return err("Dados inválidos.", 422, parsed.error.flatten());
  const result = receiveDevices(lot.id, auth.user, parsed.data.items);
  return ok({ ...result, lot: getLot(lot.id) });
}

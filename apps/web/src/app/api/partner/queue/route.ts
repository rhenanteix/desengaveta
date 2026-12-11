// GET /api/partner/queue — fila de vistoria do parceiro.
import { listInspectionQueue } from "@/lib/store";
import { ok, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = requireAuth(req, ["partner", "admin"]);
  if ("response" in auth) return auth.response;
  return ok({ devices: listInspectionQueue(auth.user) });
}

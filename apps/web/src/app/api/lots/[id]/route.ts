// GET /api/lots/[id] — detalhe do lote com isolamento multi-tenant.
import {
  canAccessLot,
  getDevicesOfLot,
  getLot,
  getPrequote,
  getProposal,
  getSettlement,
  listEvents,
} from "@/lib/store";
import { err, ok, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  if (!canAccessLot(auth.user, lot)) return err("Sem permissão.", 403);
  const devices = getDevicesOfLot(lot.id);
  return ok({
    ...lot,
    devices,
    prequote: getPrequote(lot.id),
    proposal: getProposal(lot.id),
    settlement: getSettlement(lot.id),
    events: listEvents(lot.id),
  });
}

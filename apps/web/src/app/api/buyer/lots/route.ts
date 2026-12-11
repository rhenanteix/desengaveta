// GET /api/buyer/lots — lotes disponíveis para o comprador.
import { getDevicesOfLot, listAvailableLotsForBuyer } from "@/lib/store";
import { ok, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = requireAuth(req, ["buyer", "admin"]);
  if ("response" in auth) return auth.response;
  const lots = listAvailableLotsForBuyer().map((lot) => {
    const devices = getDevicesOfLot(lot.id);
    return {
      ...lot,
      deviceCount: devices.length,
      totalExpected: devices.reduce(
        (s, d) => s + (d.prequote?.expected ?? 0),
        0,
      ),
    };
  });
  return ok({ lots });
}

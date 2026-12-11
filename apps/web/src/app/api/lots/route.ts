// GET /api/lots — lotes visíveis à organização do usuário.
// POST /api/lots — criar lote (empresa).
import { z } from "zod";
import {
  createLot,
  getDevicesOfLot,
  listLotsForUser,
} from "@/lib/store";
import { err, ok, rateLimitGuard, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const createSchema = z.object({ name: z.string().min(2).max(120) });

export async function GET(req: Request) {
  const auth = requireAuth(req);
  if ("response" in auth) return auth.response;
  const lots = listLotsForUser(auth.user).map((lot) => ({
    ...lot,
    deviceCount: getDevicesOfLot(lot.id).length,
  }));
  return ok({ lots });
}

export async function POST(req: Request) {
  const auth = requireAuth(req, ["company", "admin"]);
  if ("response" in auth) return auth.response;
  const limited = rateLimitGuard(req, 20);
  if (limited) return limited;
  const body = await readJsonBody<unknown>(req);
  const parsed = createSchema.safeParse(body);
  if (!parsed.success) return err("Dados inválidos.", 422, parsed.error.flatten());
  const lot = createLot(auth.user.orgId, parsed.data.name, auth.user);
  return ok({ lot }, 201);
}

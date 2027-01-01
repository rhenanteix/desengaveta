// GET /api/passaporte/[codigo] — passaporte público por código (capability).
// Sem PII do dono anterior; IMEI completo só aqui e na página do passaporte.
import { err, ok, rateLimitGuard } from "@/lib/api-utils";
import { getPublicPassport } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { codigo: string } }) {
  const limited = rateLimitGuard(req, 30);
  if (limited) return limited;
  const passport = getPublicPassport(params.codigo);
  if (!passport) return err("Passaporte não encontrado.", 404);
  return ok({ passport });
}

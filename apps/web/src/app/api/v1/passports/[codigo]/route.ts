// GET /api/v1/passports/{codigo} — passaporte público sem PII (capability
// pelo código/QR). Público, com rate limit por IP.
import { v1Err, v1Ok, v1RateLimitIp } from "@/lib/api-v1";
import { getPublicPassport } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { codigo: string } }) {
  const limited = v1RateLimitIp(req, 60);
  if (limited) return limited;
  const passport = getPublicPassport(params.codigo);
  if (!passport) return v1Err(req, "not_found", "Passaporte não encontrado.", 404);
  return v1Ok(req, { passport });
}

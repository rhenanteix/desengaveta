// GET /api/v1/openapi.json — OpenAPI 3.1 da API v1 de parceiro.
import { v1Ok, v1RateLimitIp } from "@/lib/api-v1";
import { OPENAPI_V1 } from "@/lib/openapi";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const limited = v1RateLimitIp(req, 120);
  if (limited) return limited;
  return v1Ok(req, OPENAPI_V1);
}

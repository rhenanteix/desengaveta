// POST /api/v1/imei/validate — só formato/Luhn, não armazena o IMEI e
// NÃO consulta base oficial (não existe API pública). Público, rate limit.
import { z } from "zod";
import { parseV1Body, v1Ok, v1RateLimitIp } from "@/lib/api-v1";
import { manualCheckInstructions } from "@/lib/imei-provider";
import { validateImeiInput } from "@/lib/provenance";
import { loadTrustPolicy } from "@/lib/trust-policy";

export const dynamic = "force-dynamic";

const schema = z.object({ imei: z.string().min(1).max(30) });

export async function POST(req: Request) {
  const limited = v1RateLimitIp(req, 60);
  if (limited) return limited;
  const parsed = await parseV1Body(req, schema);
  if ("response" in parsed) return parsed.response;
  const result = validateImeiInput(parsed.data.imei);
  return v1Ok(req, {
    valid: result.valid,
    masked: result.masked,
    message: result.message,
    officialLinks: loadTrustPolicy().officialLinks,
    manualCheck: manualCheckInstructions(),
  });
}

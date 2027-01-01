// GET /api/v1/warranty/terms — termos vigentes da garantia do selo
// (versão + hash + cláusulas). Público. Texto MODELO: requer revisão
// jurídica — o disclaimer vai na resposta.
import { v1Ok, v1RateLimitIp } from "@/lib/api-v1";
import { loadTrustPolicy } from "@/lib/trust-policy";
import { loadWarrantyTerms, warrantyTermsHash } from "@/lib/warranty";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const limited = v1RateLimitIp(req, 120);
  if (limited) return limited;
  const terms = loadWarrantyTerms();
  const policy = loadTrustPolicy();
  return v1Ok(req, {
    terms,
    termsHash: warrantyTermsHash(terms),
    warrantyMonths: policy.warrantyMonths,
    regretDays: policy.regretDays,
  });
}

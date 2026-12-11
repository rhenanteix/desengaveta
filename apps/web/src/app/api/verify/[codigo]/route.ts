// GET /api/verify/[codigo] — verificação pública de certificado.
// Não expõe dados pessoais: só confirma autenticidade.
import { verifyCertificate } from "@/lib/store";
import { ok, rateLimitGuard } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: { codigo: string } },
) {
  const limited = rateLimitGuard(req, 30);
  if (limited) return limited;
  return ok(verifyCertificate(params.codigo));
}

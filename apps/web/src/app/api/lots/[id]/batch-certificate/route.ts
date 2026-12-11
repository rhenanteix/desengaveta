// POST /api/lots/[id]/batch-certificate — emite o Certificado de
// Sanitização de Dados do lote (NIST 800-88). Exige todos os aparelhos
// vistoriados e sanitizados (regra na store).
import {
  canAccessLot,
  getBatchCertificateByLot,
  getLot,
  issueBatchCertificate,
} from "@/lib/store";
import { err, ok, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, ["partner", "admin"]);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  if (!canAccessLot(auth.user, lot)) return err("Sem permissão.", 403);
  try {
    const cert = issueBatchCertificate(lot.id, auth.user);
    return ok({ certificate: cert, url: `/certificado/${cert.batchHash}` });
  } catch (e) {
    return err(e instanceof Error ? e.message : "Não foi possível emitir.", 422);
  }
}

export async function GET(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, ["partner", "admin", "company", "buyer"]);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  if (!canAccessLot(auth.user, lot)) return err("Sem permissão.", 403);
  const cert = getBatchCertificateByLot(lot.id);
  if (!cert) return err("Certificado ainda não emitido para este lote.", 404);
  return ok({ certificate: cert, url: `/certificado/${cert.batchHash}` });
}

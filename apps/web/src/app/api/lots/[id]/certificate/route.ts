// GET /api/lots/[id]/certificate — emite (se ainda não existir) e baixa o
// certificado de apagamento/destinação em PDF (código, hash e QR code).
import { getLot, issueCertificate, listCertificates } from "@/lib/store";
import { generateCertificatePdf } from "@/lib/pdf";
import { err, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req);
  if ("response" in auth) return auth.response;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  const url = new URL(req.url);
  const type = url.searchParams.get("type") === "destination" ? "destination" : "wipe";
  const destination = url.searchParams.get("destination") ?? undefined;

  let cert = listCertificates().find((c) => c.lotId === lot.id && c.type === type);
  if (!cert) {
    try {
      cert = issueCertificate(lot.id, auth.user, type, destination);
    } catch (e) {
      return err(e instanceof Error ? e.message : "Não foi possível emitir o certificado.", 409);
    }
  }
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  const pdf = await generateCertificatePdf({
    code: cert.code,
    hash: cert.hash,
    lotCode: cert.lotCode,
    companyName: cert.companyName,
    deviceCount: cert.deviceIds.length,
    deviceLabels: cert.deviceLabels,
    issuedAt: cert.issuedAt,
    type: cert.type,
    destination: cert.destination,
    verifyUrl: `${base}/verificar/${cert.code}`,
  });
  return new Response(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="certificado-${cert.code}.pdf"`,
    },
  });
}

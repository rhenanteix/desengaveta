// GET /api/passaporte/[codigo]/pdf — Certificado Digital de Procedência
// em PDF (pdf-lib), com QR para a página pública do passaporte.
import { err, rateLimitGuard } from "@/lib/api-utils";
import { generatePassportPdf } from "@/lib/pdf";
import { formatDateTime } from "@/lib/provenance";
import { getPublicPassport } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { codigo: string } }) {
  const limited = rateLimitGuard(req, 20);
  if (limited) return limited;
  const passport = getPublicPassport(params.codigo);
  if (!passport) return err("Passaporte não encontrado.", 404);
  const origin = new URL(req.url).origin;
  const pdf = await generatePassportPdf({
    code: passport.code,
    hash: passport.hash,
    issuedAt: formatDateTime(passport.issuedAt),
    revokedAt: passport.revokedAt ? formatDateTime(passport.revokedAt) : undefined,
    revokeReason: passport.revokeReason,
    synthetic: passport.synthetic,
    deviceLabel: passport.deviceLabel,
    imeis: passport.imeis,
    gradeLabel: passport.gradeLabel,
    batteryHealthPct: passport.batteryHealthPct,
    batteryCycles: passport.batteryCycles,
    invoiceNumber: passport.invoiceNumber,
    invoiceAbsentDeclared: passport.invoiceAbsentDeclared,
    checks: passport.checks.map((c) => ({
      sourceLabel: c.sourceLabel,
      imeiMasked: c.imeiMasked,
      statusLabel: c.statusLabel,
      checkedAt: c.checkedAt ? formatDateTime(c.checkedAt) : null,
      expired: c.expired,
      synthetic: c.synthetic,
    })),
    repairs: passport.repairs.map((r) => ({
      description: r.description,
      performedAt: formatDateTime(r.performedAt),
    })),
    warrantyText: passport.warranty.text,
    passportUrl: `${origin}/passaporte/${passport.code}`,
    officialLinks: passport.officialLinks,
  });
  return new Response(pdf as unknown as BodyInit, {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `attachment; filename="certificado-procedencia-${passport.code}.pdf"`,
      "X-Robots-Tag": "noindex",
    },
  });
}

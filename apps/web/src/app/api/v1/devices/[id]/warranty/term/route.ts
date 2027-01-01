// GET /api/v1/devices/{id}/warranty/term — termo de garantia em PDF do
// aparelho (cláusulas versionadas, prazos, aceite, QR do passaporte).
import { deviceForApiKey, requestIdOf, requireApiKey, v1ErrorResponse } from "@/lib/api-v1";
import { generateWarrantyTermPdf } from "@/lib/pdf";
import { maskImeiDigits } from "@/lib/provenance";
import { currentWarrantyAcceptance, getPublicPassport } from "@/lib/store";
import { loadWarrantyTerms, warrantyTermsHash } from "@/lib/warranty";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "warranty:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  const { device } = found;
  try {
    const terms = loadWarrantyTerms();
    const acceptance = currentWarrantyAcceptance(device);
    const base = process.env.NEXTAUTH_URL ?? new URL(req.url).origin;
    const passport = device.passport ? getPublicPassport(device.passport.code) : null;
    const pdf = await generateWarrantyTermPdf({
      deviceLabel: `${device.brand} ${device.model} · ${device.storageGb} GB`,
      imeisMasked: [device.imei, device.imei2]
        .filter(Boolean)
        .map((i) => maskImeiDigits(i as string)),
      passportCode: device.passport?.code,
      passportUrl: device.passport ? `${base}/passaporte/${device.passport.code}` : undefined,
      sellerLabel: acceptance?.acceptedByLabel ?? "Empresa vendedora parceira (aceite pendente)",
      termsVersion: terms.version,
      termsHash: warrantyTermsHash(terms),
      disclaimer: terms.disclaimer,
      parties: terms.parties,
      clauses: terms.clauses,
      acceptedAt: acceptance?.acceptedAt,
      soldAt: device.warrantySale?.soldAt,
      regretEndsAt: device.warrantySale?.regretEndsAt,
      warrantyEndsAt: device.warrantySale?.warrantyEndsAt,
      synthetic: Boolean(passport?.synthetic),
    });
    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="termo-garantia-${device.passport?.code ?? device.id}.pdf"`,
        "X-Request-Id": requestIdOf(req),
      },
    });
  } catch (e) {
    return v1ErrorResponse(req, e);
  }
}

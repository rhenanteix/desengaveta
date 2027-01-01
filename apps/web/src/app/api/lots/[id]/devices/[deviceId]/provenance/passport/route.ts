// POST .../provenance/passport — emite o passaporte digital do aparelho.
// Só emite com o checklist do selo completo; senão 422 listando o que falta.
import { err, ok } from "@/lib/api-utils";
import { guardProvenanceDevice } from "@/lib/provenance-api";
import { SealChecklistError, issueDevicePassport } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: { id: string; deviceId: string } },
) {
  const guard = guardProvenanceDevice(req, params.id, params.deviceId, { rateLimit: 20 });
  if ("response" in guard) return guard.response;
  try {
    const passport = issueDevicePassport(params.deviceId, guard.user);
    return ok(
      {
        passport: {
          code: passport.code,
          hash: passport.hash,
          issuedAt: passport.issuedAt,
        },
        url: `/passaporte/${passport.code}`,
      },
      201,
    );
  } catch (e) {
    if (e instanceof SealChecklistError) {
      return err(e.message, 422, { missing: e.missing });
    }
    return err(e instanceof Error ? e.message : "Não foi possível emitir.", 422);
  }
}

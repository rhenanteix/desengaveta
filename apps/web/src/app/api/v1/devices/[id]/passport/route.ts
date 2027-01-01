// POST /api/v1/devices/{id}/passport — emite o passaporte só com o
// checklist completo (inclui aceite da garantia vigente). Incompleto:
// 422 seal_checklist_incomplete com a lista do que falta.
import {
  deviceForApiKey,
  requireApiKey,
  v1Err,
  v1ErrorResponse,
  withIdempotency,
} from "@/lib/api-v1";
import {
  SealChecklistError,
  getPublicPassport,
  issueDevicePassport,
} from "@/lib/store";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "provenance:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  let raw: unknown = {};
  try {
    raw = await req.json();
  } catch {
    raw = {};
  }
  try {
    return await withIdempotency(req, auth, raw, async () => {
      const passport = issueDevicePassport(params.id, auth.user);
      return {
        status: 201,
        body: {
          passport: {
            code: passport.code,
            hash: passport.hash,
            issuedAt: passport.issuedAt,
            url: `/passaporte/${passport.code}`,
            apiUrl: `/api/v1/passports/${passport.code}`,
          },
          public: getPublicPassport(passport.code),
        },
      };
    });
  } catch (e) {
    if (e instanceof SealChecklistError) {
      return v1Err(req, "seal_checklist_incomplete", e.message, 422, { missing: e.missing });
    }
    return v1ErrorResponse(req, e);
  }
}

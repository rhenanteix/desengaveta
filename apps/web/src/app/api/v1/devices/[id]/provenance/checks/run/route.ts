// POST /api/v1/devices/{id}/provenance/checks/run — tenta o provedor
// externo AUTORIZADO/CONTRATADO (IMEI_PROVIDER_URL/API_KEY). Sem
// configuração: 501 provider_not_configured + instruções manuais.
// Nunca raspa Anatel/Celular Seguro, nunca contorna captcha/gov.br,
// nunca inventa resultado.
import { z } from "zod";
import {
  deviceForApiKey,
  parseV1Body,
  requireApiKey,
  v1Err,
  v1ErrorResponse,
  withIdempotency,
} from "@/lib/api-v1";
import { ImeiProviderError, runImeiProviderCheck } from "@/lib/imei-provider";
import { normalizeImei } from "@/lib/provenance";
import { getSealChecklistForDevice, recordProvenanceCheck } from "@/lib/store";

export const dynamic = "force-dynamic";

const schema = z.object({
  imei: z.string().min(15).max(25),
  source: z.enum(["anatel", "celular-seguro"]),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "provenance:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  const parsed = await parseV1Body(req, schema);
  if ("response" in parsed) return parsed.response;
  const imei = normalizeImei(parsed.data.imei);
  const deviceImeis = [found.device.imei, found.device.imei2]
    .filter(Boolean)
    .map((i) => normalizeImei(i as string));
  if (!deviceImeis.includes(imei)) {
    return v1Err(
      req,
      "validation_error",
      "O IMEI informado não é o IMEI (nem o IMEI 2) deste aparelho.",
      422,
    );
  }
  try {
    return await withIdempotency(req, auth, parsed.raw, async () => {
      const provider = await runImeiProviderCheck({
        imei,
        source: parsed.data.source,
      });
      const result = recordProvenanceCheck(
        params.id,
        {
          imei,
          source: parsed.data.source,
          status: provider.status,
          checkedAt: provider.checkedAt,
          note: provider.note,
          origin: "provider",
          providerExternalId: provider.externalId,
        },
        auth.user,
      );
      return {
        status: 201,
        body: { ...result, checklist: getSealChecklistForDevice(params.id) },
      };
    });
  } catch (e) {
    if (e instanceof ImeiProviderError) {
      return v1Err(req, e.code, e.message, e.httpStatus, e.details);
    }
    return v1ErrorResponse(req, e);
  }
}

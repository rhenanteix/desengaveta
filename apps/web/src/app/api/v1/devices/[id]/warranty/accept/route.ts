// POST /api/v1/devices/{id}/warranty/accept — aceite imutável dos termos
// vigentes pela vendedora parceira (quem/quando/IP/user-agent + hash).
import { z } from "zod";
import {
  deviceForApiKey,
  parseV1Body,
  requireApiKey,
  v1ErrorResponse,
  withIdempotency,
} from "@/lib/api-v1";
import { clientIp } from "@/lib/rate-limit";
import { acceptWarrantyTerms, getSealChecklistForDevice } from "@/lib/store";

export const dynamic = "force-dynamic";

const schema = z.object({ termsVersion: z.string().max(50).optional() });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "warranty:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  let raw: unknown = {};
  let data: { termsVersion?: string } = {};
  const text = await req.text();
  if (text.trim()) {
    const parsed = await parseV1Body(
      new Request(req.url, { method: "POST", headers: req.headers, body: text }),
      schema,
    );
    if ("response" in parsed) return parsed.response;
    data = parsed.data;
    raw = parsed.raw;
  }
  try {
    return await withIdempotency(req, auth, raw, async () => {
      const acceptance = acceptWarrantyTerms(
        params.id,
        {
          termsVersion: data.termsVersion,
          ip: clientIp(req),
          userAgent: req.headers.get("user-agent") ?? undefined,
        },
        auth.user,
      );
      return {
        status: 201,
        body: { acceptance, checklist: getSealChecklistForDevice(params.id) },
      };
    });
  } catch (e) {
    return v1ErrorResponse(req, e);
  }
}

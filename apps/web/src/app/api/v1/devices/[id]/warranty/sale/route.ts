// POST /api/v1/devices/{id}/warranty/sale — registra a venda e calcula
// os prazos: fim dos 7 dias de arrependimento e dos 12 meses de garantia.
import { z } from "zod";
import {
  deviceForApiKey,
  parseV1Body,
  requireApiKey,
  v1ErrorResponse,
  withIdempotency,
} from "@/lib/api-v1";
import { registerWarrantySale } from "@/lib/store";

export const dynamic = "force-dynamic";

const schema = z.object({ soldAt: z.string().max(40).optional() });

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "warranty:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  let raw: unknown = {};
  let data: { soldAt?: string } = {};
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
      const sale = registerWarrantySale(params.id, data, auth.user);
      return { status: 201, body: { sale } };
    });
  } catch (e) {
    return v1ErrorResponse(req, e);
  }
}

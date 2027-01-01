// Acionamentos de garantia: POST abre (arrependimento ou garantia
// técnica, com conferência de prazo), GET lista paginado,
// PATCH atualiza status/resolução.
import { z } from "zod";
import {
  deviceForApiKey,
  paginate,
  parsePagination,
  parseV1Body,
  requireApiKey,
  v1ErrorResponse,
  v1Ok,
  withIdempotency,
} from "@/lib/api-v1";
import { openWarrantyClaim, updateWarrantyClaim } from "@/lib/store";

export const dynamic = "force-dynamic";

const openSchema = z.object({
  kind: z.enum(["arrependimento", "garantia-tecnica"]),
  description: z.string().min(3).max(2000),
});

const updateSchema = z.object({
  claimId: z.string().uuid(),
  status: z.enum(["aberto", "em-atendimento", "resolvido", "negado", "cancelado"]),
  resolution: z.string().max(2000).optional(),
});

export async function POST(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "warranty:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  const parsed = await parseV1Body(req, openSchema);
  if ("response" in parsed) return parsed.response;
  try {
    return await withIdempotency(req, auth, parsed.raw, async () => {
      const claim = openWarrantyClaim(params.id, parsed.data, auth.user);
      return { status: 201, body: { claim } };
    });
  } catch (e) {
    return v1ErrorResponse(req, e);
  }
}

export async function GET(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "warranty:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  const claims = [...(found.device.warrantyClaims ?? [])].sort((a, b) =>
    b.openedAt.localeCompare(a.openedAt),
  );
  return v1Ok(req, paginate(claims, parsePagination(req)));
}

export async function PATCH(req: Request, { params }: { params: { id: string } }) {
  const auth = requireApiKey(req, "warranty:write");
  if ("response" in auth) return auth.response;
  const found = deviceForApiKey(req, auth, params.id);
  if ("response" in found) return found.response;
  const parsed = await parseV1Body(req, updateSchema);
  if ("response" in parsed) return parsed.response;
  try {
    const claim = updateWarrantyClaim(
      params.id,
      parsed.data.claimId,
      { status: parsed.data.status, resolution: parsed.data.resolution },
      auth.user,
    );
    return v1Ok(req, { claim });
  } catch (e) {
    return v1ErrorResponse(req, e);
  }
}

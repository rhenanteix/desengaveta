// Chaves de API de parceiro (admin logado): criar (segredo exibido UMA
// vez, guardado só como hash), listar sem segredo. Revogar: DELETE [id].
import { z } from "zod";
import { requireAuth } from "@/lib/api-utils";
import { parseV1Body, v1ErrorResponse, v1Ok } from "@/lib/api-v1";
import { API_SCOPES, createApiKey, listApiKeys, listOrgs } from "@/lib/store";

export const dynamic = "force-dynamic";

const schema = z.object({
  orgId: z.string().min(1),
  name: z.string().min(2).max(120),
  scopes: z.array(z.enum(API_SCOPES as [string, ...string[]])).min(1),
});

export async function POST(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const parsed = await parseV1Body(req, schema);
  if ("response" in parsed) return parsed.response;
  try {
    const { record, secret } = createApiKey(
      {
        orgId: parsed.data.orgId,
        name: parsed.data.name,
        scopes: parsed.data.scopes as never,
      },
      auth.user,
    );
    const { keyHash: _omit, ...publicRecord } = record;
    return v1Ok(
      req,
      {
        apiKey: publicRecord,
        secret,
        warning:
          "Guarde a chave agora: ela é exibida uma única vez e no servidor fica só o hash SHA-256.",
      },
      201,
    );
  } catch (e) {
    return v1ErrorResponse(req, e);
  }
}

export async function GET(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const orgId = new URL(req.url).searchParams.get("orgId") ?? undefined;
  return v1Ok(req, {
    data: listApiKeys(orgId),
    organizations: listOrgs().map((o) => ({ id: o.id, name: o.name, type: o.type })),
    scopes: API_SCOPES,
  });
}

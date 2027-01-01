// Revogação de chave de API (admin logado). Efeito imediato.
import { requireAuth } from "@/lib/api-utils";
import { v1Err, v1Ok } from "@/lib/api-v1";
import { revokeApiKey } from "@/lib/store";

export const dynamic = "force-dynamic";

export async function DELETE(req: Request, { params }: { params: { id: string } }) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  if (!revokeApiKey(params.id)) {
    return v1Err(req, "not_found", "Chave não encontrada ou já revogada.", 404);
  }
  return v1Ok(req, { revoked: true, id: params.id });
}

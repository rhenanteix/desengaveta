// POST /api/admin/invite — convite de usuário por e-mail.
import { z } from "zod";
import { inviteUser } from "@/lib/store";
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

const inviteSchema = z.object({
  orgId: z.string().min(1),
  name: z.string().min(1).max(120),
  email: z.string().email(),
  role: z.enum(["admin", "company", "partner", "buyer"]),
});

export async function POST(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const body = await readJsonBody<unknown>(req);
  const parsed = inviteSchema.safeParse(body);
  if (!parsed.success) return err("Dados inválidos.", 422, parsed.error.flatten());
  const user = inviteUser(parsed.data.orgId, parsed.data.name, parsed.data.email, parsed.data.role);
  if (!user) return err("Organização não encontrada.", 404);
  // Nesta versão o convidado entra pelo link mágico na página de login.
  return ok({ invited: true, email: user.email }, 201);
}

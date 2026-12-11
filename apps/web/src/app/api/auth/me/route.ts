// GET /api/auth/me — usuário da sessão atual.
import { err, ok, sessionFromRequest } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const user = sessionFromRequest(req);
  if (!user) return err("Não autenticado.", 401);
  return ok({ user });
}

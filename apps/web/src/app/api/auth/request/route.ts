// POST /api/auth/request — gera o link mágico (dev: devolve o link).
import { z } from "zod";
import { isDevAuth, requestMagicLink } from "@/lib/auth";
import { err, ok, rateLimitGuard, readJsonBody } from "@/lib/api-utils";
import { sendMagicLinkEmail } from "@/lib/notify";

export const dynamic = "force-dynamic";

const schema = z.object({ email: z.string().email() });

export async function POST(req: Request) {
  // O limite existe para não abusar do envio de e-mail em produção. Em
  // dev o link volta na resposta (não há e-mail para proteger) e os testes
  // e2e fazem vários logins por minuto do mesmo IP — sem o limite, o fluxo
  // B2B esbarrava em 429 no meio da troca de papéis.
  if (!isDevAuth()) {
    const limited = rateLimitGuard(req, 10);
    if (limited) return limited;
  }
  const body = await readJsonBody<unknown>(req);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return err("E-mail inválido.", 422);
  const result = requestMagicLink(parsed.data.email);
  if (!result) {
    // Não revela se o e-mail existe.
    return ok({ sent: true });
  }
  // Produção: link por e-mail (Resend). Dev/demo: devolve aqui também.
  if (!isDevAuth()) {
    await sendMagicLinkEmail(parsed.data.email, result.link);
  }
  return ok({ sent: true, ...(isDevAuth() ? { devLink: result.link } : {}) });
}

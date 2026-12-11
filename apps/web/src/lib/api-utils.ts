// Utilitários compartilhados das rotas de API: respostas, sessão e guards.
import { NextResponse } from "next/server";
import { getSessionUserFromToken, SESSION_COOKIE } from "./auth";
import { findUserById, type SessionUser } from "./store";
import { clientIp, rateLimit } from "./rate-limit";

export function ok(data: unknown, status = 200): NextResponse {
  return NextResponse.json(data, { status });
}

export function err(
  message: string,
  status = 400,
  details?: unknown,
): NextResponse {
  return NextResponse.json(
    { error: { message, ...(details ? { details } : {}) } },
    { status },
  );
}

/** Lê o usuário da sessão a partir do cookie da requisição. */
export function sessionFromRequest(req: Request): SessionUser | null {
  const cookieHeader = req.headers.get("cookie") ?? "";
  const match = cookieHeader
    .split(";")
    .map((c) => c.trim())
    .find((c) => c.startsWith(`${SESSION_COOKIE}=`));
  if (!match) return null;
  const token = decodeURIComponent(match.slice(SESSION_COOKIE.length + 1));
  const user = getSessionUserFromToken(token);
  return user ? findUserById(user.id) : null;
}

export function requireAuth(
  req: Request,
  roles?: SessionUser["role"][],
): { user: SessionUser } | { response: NextResponse } {
  const user = sessionFromRequest(req);
  if (!user) return { response: err("Não autenticado.", 401) };
  if (roles && !roles.includes(user.role)) {
    return { response: err("Sem permissão para esta operação.", 403) };
  }
  return { user };
}

/** Aplica rate limit por IP; retorna uma resposta de erro ou null. */
// O balde é por rota + IP: antes era um único balde por IP para todas as
// rotas, então um fluxo normal (criar lote, importar, enviar, pré-avaliar…)
// esgotava o orçamento do /api/auth/request (10/min) e o login passava a
// retornar 429 no meio do fluxo.
export function rateLimitGuard(
  req: Request,
  limit = 20,
): NextResponse | null {
  const ip = clientIp(req);
  const path = new URL(req.url).pathname;
  const result = rateLimit(`ip:${ip}:${path}`, limit);
  if (!result.ok) {
    const res = err(
      "Muitas requisições. Tente novamente em instantes.",
      429,
    );
    res.headers.set("Retry-After", String(result.retryAfterSeconds));
    return res;
  }
  return null;
}

export async function readJsonBody<T>(req: Request): Promise<T | null> {
  try {
    return (await req.json()) as T;
  } catch {
    return null;
  }
}

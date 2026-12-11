// Auth por link mágico (Auth.js em versão futura; por ora, fluxo dev).
// Em produção, o token só vai por e-mail. Em dev (NODE_ENV != production
// ou DEMO_MODE=true), a rota de request devolve o link para facilitar testes.
import { randomBytes } from "crypto";
import { cookies } from "next/headers";
import {
  findUserByEmail,
  findUserById,
  type SessionUser,
} from "./store";

export const SESSION_COOKIE = "dg_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000;

interface MagicToken {
  token: string;
  email: string;
  expiresAt: number;
}

interface Session {
  token: string;
  userId: string;
  expiresAt: number;
}

const magicTokens = getGlobalMap<string, MagicToken>("__desengavetaMagicTokens");
const sessions = getGlobalMap<string, Session>("__desengavetaSessions");

function getGlobalMap<K, V>(key: string): Map<K, V> {
  const g = globalThis as unknown as Record<string, Map<K, V> | undefined>;
  return (g[key] ??= new Map<K, V>());
}

export function isDevAuth(): boolean {
  return (
    process.env.NODE_ENV !== "production" ||
    process.env.DEMO_MODE === "true"
  );
}

export function requestMagicLink(email: string): {
  token: string;
  link: string;
} | null {
  const user = findUserByEmail(email);
  if (!user) return null;
  const token = randomBytes(24).toString("hex");
  magicTokens.set(token, {
    token,
    email: user.email,
    expiresAt: Date.now() + 15 * 60 * 1000,
  });
  const base = process.env.NEXTAUTH_URL ?? "http://localhost:3000";
  return { token, link: `${base}/api/auth/callback?token=${token}` };
}

/** Valida o token mágico e cria uma sessão. Retorna usuário + token da sessão. */
export function consumeMagicToken(token: string): {
  user: SessionUser;
  sessionToken: string;
} | null {
  const record = magicTokens.get(token);
  if (!record || Date.now() > record.expiresAt) return null;
  magicTokens.delete(token);
  const user = findUserByEmail(record.email);
  if (!user) return null;
  const sessionToken = randomBytes(32).toString("hex");
  sessions.set(sessionToken, {
    token: sessionToken,
    userId: user.id,
    expiresAt: Date.now() + SESSION_TTL_MS,
  });
  return { user, sessionToken };
}

export function setSessionCookie(token: string): void {
  cookies().set(SESSION_COOKIE, token, {
    httpOnly: true,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    maxAge: Math.floor(SESSION_TTL_MS / 1000),
  });
}

export function clearSessionCookie(): void {
  cookies().delete(SESSION_COOKIE);
}

export function getSessionUser(): SessionUser | null {
  const token = cookies().get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = sessions.get(token);
  if (!session || Date.now() > session.expiresAt) {
    if (session) sessions.delete(token);
    return null;
  }
  // Re-resolve o usuário a partir do store (fonte da verdade).
  return findUserById(session.userId);
}

export function getSessionUserFromToken(token: string): SessionUser | null {
  const session = sessions.get(token);
  if (!session || Date.now() > session.expiresAt) return null;
  return findUserById(session.userId);
}

// Snapshot de sessões/tokens para persistência (lib/persistence.ts).
export interface AuthSnapshot {
  magicTokens: MagicToken[];
  sessions: Session[];
}

export function serializeAuth(): AuthSnapshot {
  const now = Date.now();
  return {
    magicTokens: [...magicTokens.values()].filter((t) => t.expiresAt > now),
    sessions: [...sessions.values()].filter((s) => s.expiresAt > now),
  };
}

export function restoreAuth(snapshot: AuthSnapshot): void {
  const now = Date.now();
  magicTokens.clear();
  sessions.clear();
  for (const t of snapshot.magicTokens) {
    if (t.expiresAt > now) magicTokens.set(t.token, t);
  }
  for (const s of snapshot.sessions) {
    if (s.expiresAt > now) sessions.set(s.token, s);
  }
}

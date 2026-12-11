// GET /api/auth/callback?token=… — valida o link mágico, cria a sessão
// (cookie httpOnly) e redireciona para o portal do papel do usuário.
import { NextResponse } from "next/server";
import { consumeMagicToken, setSessionCookie } from "@/lib/auth";

export const dynamic = "force-dynamic";

const PORTAL_BY_ROLE: Record<string, string> = {
  admin: "/admin",
  company: "/empresa",
  partner: "/parceiro",
  buyer: "/comprador",
};

export async function GET(req: Request) {
  const url = new URL(req.url);
  const token = url.searchParams.get("token") ?? "";
  const result = consumeMagicToken(token);
  if (!result) {
    return NextResponse.redirect(new URL("/login?error=invalid", req.url));
  }
  setSessionCookie(result.sessionToken);
  const dest = PORTAL_BY_ROLE[result.user.role] ?? "/";
  return NextResponse.redirect(new URL(dest, req.url));
}

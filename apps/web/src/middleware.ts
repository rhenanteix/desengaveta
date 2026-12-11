// Modo de manutenção: com MAINTENANCE_MODE=true, tudo (exceto health/ready
// e assets) responde 503 com mensagem simples, sem vazar detalhes.
// Ver docs/deploy.md ("Modo de manutenção").
import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";
import { isMaintenanceMode } from "./lib/feature-flags";

const ALLOW = [/^\/api\/health/, /^\/api\/ready/, /^\/_next\//, /^\/favicon/];

export function middleware(req: NextRequest) {
  if (!isMaintenanceMode()) return NextResponse.next();
  const { pathname } = req.nextUrl;
  if (ALLOW.some((re) => re.test(pathname))) return NextResponse.next();
  return new NextResponse("Desengaveta em manutenção programada. Voltamos em instantes.", {
    status: 503,
    headers: { "Retry-After": "120", "Content-Type": "text/plain; charset=utf-8" },
  });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico).*)"],
};

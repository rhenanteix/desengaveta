// Readiness: o serviço está pronto para receber tráfego?
// - store em memória acessível (seed)
// - tabelas/config de preço carregáveis
// - se DATABASE_URL estiver configurada, o Postgres responde em TCP
//   (2s); inalcançável => 503 (em produção com banco, não fingir pronto).
// Health (liveness) continua em /api/health.
import { connect } from "net";
import { NextResponse } from "next/server";
import { ensureSeed, listLotsForUser, findUserByEmail } from "@/lib/store";
import { loadPrices, loadPricingConfig } from "@/lib/prices";
import { logger } from "@/lib/log";

export const dynamic = "force-dynamic";

function tcpReachable(urlString: string, timeoutMs = 2000): Promise<boolean> {
  return new Promise((resolve) => {
    let host = "localhost";
    let port = 5432;
    try {
      const u = new URL(urlString);
      host = u.hostname || "localhost";
      port = Number(u.port || 5432);
    } catch {
      resolve(false);
      return;
    }
    const socket = connect({ host, port });
    const timer = setTimeout(() => {
      socket.destroy();
      resolve(false);
    }, timeoutMs);
    socket.once("connect", () => {
      clearTimeout(timer);
      socket.end();
      resolve(true);
    });
    socket.once("error", () => {
      clearTimeout(timer);
      resolve(false);
    });
  });
}

export async function GET() {
  const checks: Record<string, string> = {};
  try {
    ensureSeed();
    const admin =
      findUserByEmail(process.env.ADMIN_EMAIL ?? "") ?? findUserByEmail("admin@desengaveta.dev");
    if (!admin) throw new Error("admin seed ausente");
    listLotsForUser(admin);
    checks.store = "ok";
  } catch {
    checks.store = "error";
  }
  try {
    const prices = loadPrices();
    loadPricingConfig();
    checks.prices = prices.models.length > 0 ? "ok" : "empty";
  } catch {
    checks.prices = "error";
  }
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    checks.database = "not-configured";
  } else {
    checks.database = (await tcpReachable(dbUrl)) ? "reachable" : "unreachable";
  }

  const ready =
    checks.store === "ok" && checks.prices === "ok" && checks.database !== "unreachable";

  logger.info("ready_check", { ready, checks: Object.keys(checks) });
  return NextResponse.json(
    { ready, service: "desengaveta-web", time: new Date().toISOString(), checks },
    { status: ready ? 200 : 503 },
  );
}

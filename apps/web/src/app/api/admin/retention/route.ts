// POST /api/admin/retention — executa a limpeza de retenção de leads.
import { purgeOldLeads } from "@/lib/store";
import { retentionDays } from "@/lib/prices";
import { ok, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const days = retentionDays();
  const removed = purgeOldLeads(days);
  return ok({ removed, retentionDays: days });
}

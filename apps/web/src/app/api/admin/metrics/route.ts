// GET /api/admin/metrics — painel de calibração e métricas; ?format=csv exporta.
import { getMetrics } from "@/lib/store";
import { ok, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const metrics = getMetrics();
  const url = new URL(req.url);
  if (url.searchParams.get("format") === "csv") {
    const rows: [string, string][] = [
      ["totalCompared", String(metrics.divergence.totalCompared)],
      ["mismatches", String(metrics.divergence.mismatches)],
      ["mismatchRate", metrics.divergence.mismatchRate === null ? "" : String(metrics.divergence.mismatchRate)],
      ["avgGradeDelta", metrics.divergence.avgGradeDelta === null ? "" : String(metrics.divergence.avgGradeDelta)],
      ["acceptanceRate", metrics.acceptanceRate === null ? "" : String(metrics.acceptanceRate)],
      ["inspectionCostPerDevice", metrics.inspectionCostPerDevice === null ? "" : String(metrics.inspectionCostPerDevice)],
      ["lots", String(metrics.totals.lots)],
      ["devices", String(metrics.totals.devices)],
      ["leads", String(metrics.totals.leads)],
      ["certificates", String(metrics.totals.certificates)],
      ...Object.entries(metrics.avgHoursPerStage).map(
        ([k, v]): [string, string] => [`hours:${k}`, v === null ? "" : String(v)],
      ),
    ];
    const csv = ["metric,value", ...rows.map(([k, v]) => `${k},${v}`)].join("\n");
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="metrics.csv"',
      },
    });
  }
  return ok({ metrics });
}

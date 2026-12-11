// GET /api/admin/leads — lista leads; ?format=csv exporta CSV.
import { listLeads } from "@/lib/store";
import { err, ok, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

function toCsv(rows: Record<string, unknown>[], columns: string[]): string {
  const escape = (v: unknown): string => {
    const s = v === undefined || v === null ? "" : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [
    columns.join(","),
    ...rows.map((r) => columns.map((c) => escape(r[c])).join(",")),
  ];
  return lines.join("\n");
}

export async function GET(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return auth.response;
  const url = new URL(req.url);
  const leads = listLeads();
  if (url.searchParams.get("format") === "csv") {
    const csv = toCsv(
      leads.map((l) => ({
        id: l.id,
        kind: l.kind,
        name: l.name ?? "",
        company: l.company ?? "",
        email: l.email,
        phone: l.phone ?? l.whatsapp ?? "",
        model: l.model ?? "",
        quantity: l.quantity ?? "",
        audience: l.audience ?? "",
        notes: l.notes ?? "",
        createdAt: l.createdAt,
      })),
      ["id", "kind", "name", "company", "email", "phone", "model", "quantity", "audience", "notes", "createdAt"],
    );
    return new Response(csv, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="leads.csv"',
      },
    });
  }
  return ok({ leads });
}

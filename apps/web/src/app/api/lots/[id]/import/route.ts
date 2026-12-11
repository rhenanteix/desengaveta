// POST /api/lots/[id]/import — upload CSV de aparelhos.
// Validação linha a linha (IMEI Luhn, duplicidade, modelo existente).
// Importação parcial: linhas válidas entram; erros voltam no relatório.
import { canAccessLot, getDevicesOfLot, getLot, importDevices } from "@/lib/store";
import { MAX_CSV_BYTES, parseLotCsv } from "@/lib/csv";
import { err, ok, rateLimitGuard, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

export async function POST(
  req: Request,
  { params }: { params: { id: string } },
) {
  const auth = requireAuth(req, ["company", "admin"]);
  if ("response" in auth) return auth.response;
  const limited = rateLimitGuard(req, 10);
  if (limited) return limited;
  const lot = getLot(params.id);
  if (!lot) return err("Lote não encontrado.", 404);
  if (!canAccessLot(auth.user, lot)) return err("Sem permissão.", 403);
  if (lot.state !== "DRAFT") {
    return err("Só é possível importar aparelhos enquanto o lote está em rascunho.", 409);
  }
  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  if (!file || typeof file === "string") {
    return err("Envie um arquivo CSV no campo 'file'.", 400);
  }
  if (file.size > MAX_CSV_BYTES) {
    return err("Arquivo maior que o limite de 2 MB.", 413);
  }
  const text = await file.text();
  const existingImeis = new Set(getDevicesOfLot(lot.id).map((d) => d.imei));
  const result = parseLotCsv(text, existingImeis);
  // Avisos de "modelo sem preço" não bloqueiam; erros de validação sim.
  const blocking = result.errors.filter((e) => e.field !== "model");
  const imported = blocking.length === 0 ? result.devices : [];
  if (imported.length > 0) importDevices(lot.id, imported, auth.user);
  return ok({
    imported: imported.length,
    totalRows: result.totalRows,
    errors: result.errors,
  });
}

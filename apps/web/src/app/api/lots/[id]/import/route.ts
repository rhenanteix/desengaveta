// POST /api/lots/[id]/import — upload de planilha (CSV ou XLSX) de
// aparelhos. Validação linha a linha (IMEI Luhn, duplicidade, catálogo
// com match aproximado). Importação auditada (batch_imports/store):
// linhas válidas entram; erros voltam no relatório.
import {
  canAccessLot,
  getDevicesOfLot,
  getLot,
  importDevices,
  recordImportBatch,
} from "@/lib/store";
import {
  MAX_CSV_BYTES,
  MAX_XLSX_BYTES,
  parseLotCsv,
  parseLotXlsx,
  type CsvParseResult,
} from "@/lib/csv";
import { err, ok, rateLimitGuard, requireAuth } from "@/lib/api-utils";

export const dynamic = "force-dynamic";

function isXlsx(file: File): boolean {
  return (
    file.name.toLowerCase().endsWith(".xlsx") ||
    file.type ===
      "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
  );
}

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
    return err("Envie um arquivo CSV ou XLSX no campo 'file'.", 400);
  }
  const xlsx = isXlsx(file);
  const maxBytes = xlsx ? MAX_XLSX_BYTES : MAX_CSV_BYTES;
  if (file.size > maxBytes) {
    return err(`Arquivo maior que o limite de ${Math.round(maxBytes / 1024 / 1024)} MB.`, 413);
  }
  const existingImeis = new Set(getDevicesOfLot(lot.id).map((d) => d.imei));
  let result: CsvParseResult;
  try {
    result = xlsx
      ? await parseLotXlsx(await file.arrayBuffer(), existingImeis)
      : parseLotCsv(await file.text(), existingImeis);
  } catch {
    return err("Não foi possível ler a planilha — verifique o arquivo e tente de novo.", 422);
  }
  // Avisos de "modelo sem preço/reconhecido" não bloqueiam; erros de validação sim.
  const blocking = result.errors.filter((e) => e.field !== "model");
  const imported = blocking.length === 0 ? result.devices : [];
  if (imported.length > 0) importDevices(lot.id, imported, auth.user);
  const audit = recordImportBatch({
    lotId: lot.id,
    fileName: file.name,
    format: xlsx ? "xlsx" : "csv",
    totalRows: result.totalRows,
    validRows: imported.length,
    invalidRows: Math.max(0, result.totalRows - imported.length),
    errors: result.errors,
    importedBy: auth.user.email,
  });
  return ok({
    imported: imported.length,
    totalRows: result.totalRows,
    errors: result.errors,
    importBatchId: audit.id,
  });
}

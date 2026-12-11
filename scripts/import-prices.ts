/**
 * Importa preços reais coletados (CSV) e gera data/prices.json no formato
 * que o motor consome, com proveniência por registro.
 *
 * Uso:
 *   pnpm prices:import caminho/coleta.csv [--out data/prices.json] [--version 1.0.0]
 *
 * Regras (ver docs/price-data.md):
 * - registro sem fonte, data de coleta ou coletor é REJEITADO;
 * - `verified: true` só nasce se todos os registros estiverem
 *   review_status=approved com reviewed_by preenchido;
 * - mesmo com verified=true no arquivo, a interface só tira o aviso de
 *   "valores de exemplo" se PRICE_DATA_VERIFIED=true no ambiente.
 */
import { readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { importPricesCsv } from "@desengaveta/engine";

const args = process.argv.slice(2);
const input = args.find((a) => !a.startsWith("--"));
function flag(name: string): string | undefined {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
}

if (!input) {
  console.error(
    "Uso: pnpm prices:import <coleta.csv> [--out data/prices.json] [--version 1.0.0]",
  );
  process.exit(2);
}

const out = flag("--out") ?? path.resolve("data/prices.json");
const version = flag("--version") ?? "1.0.0";
const csv = readFileSync(path.resolve(input), "utf-8");
const result = importPricesCsv(csv, { version });

if (!result.ok) {
  console.error(`Importação recusada: ${result.errors.length} erro(s).`);
  for (const e of result.errors) {
    console.error(e.line > 0 ? `  linha ${e.line}: ${e.message}` : `  ${e.message}`);
  }
  console.error("Nenhum arquivo foi gerado. Corrija a coleta e rode de novo.");
  process.exit(1);
}

writeFileSync(out, `${JSON.stringify(result.table, null, 2)}\n`, "utf-8");
console.log(
  `OK: ${result.table.models.length} modelo(s), ${result.table.provenance.length} registro(s) com proveniência → ${out}`,
);
console.log(
  result.table.verified
    ? "Base VERIFICADA (todos aprovados e revisados). Para a interface usar: PRICE_DATA_VERIFIED=true."
    : "Base NÃO verificada (há registro em draft/in_review). A interface continua exibindo 'valores de exemplo'.",
);

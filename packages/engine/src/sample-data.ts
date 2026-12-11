import { readFileSync } from "node:fs";
import { parsePriceTable, parsePricingConfig, type PriceTable, type PricingConfig } from "./index";

/**
 * Carrega os dados de exemplo versionados em `data/` (raiz do monorepo).
 *
 * Nota de implementação: a leitura é feita com `fs` + `new URL(...)` em vez
 * de `import` estático de JSON, porque os arquivos vivem fora de `src/` e um
 * import estático quebraria o `rootDir` do TypeScript neste pacote. O conteúdo
 * é validado com Zod antes de ser devolvido, então um JSON inválido falha
 * alto aqui, e não dentro do motor.
 */
export function loadSampleData(): { prices: PriceTable; config: PricingConfig } {
  const base = new URL("../../../data/", import.meta.url);
  const stripMeta = (data: unknown): unknown => {
    if (data && typeof data === "object" && !Array.isArray(data) && "$schema" in data) {
      const rest = { ...(data as Record<string, unknown>) };
      delete rest["$schema"];
      return rest;
    }
    return data;
  };
  const prices = parsePriceTable(stripMeta(JSON.parse(readFileSync(new URL("prices.sample.json", base), "utf-8"))));
  const config = parsePricingConfig(
    stripMeta(JSON.parse(readFileSync(new URL("pricing-config.sample.json", base), "utf-8"))),
  );
  return { prices, config };
}

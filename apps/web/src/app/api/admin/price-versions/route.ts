// Versões de tabela de preços (Fase 3.2): listar (com flag derivada e
// cobertura), importar CSV validado como DRAFT e transicionar status
// (DRAFT -> IN_REVIEW -> PUBLISHED -> ARCHIVED; publicar exige revisor).
// Persistência em data/ (dev/staging em container). Em produção o caminho
// definitivo é a tabela price_entries (packages/db) + revisão em PR —
// ver docs/pilot/price-data-guide.md.
import { err, ok, readJsonBody, requireAuth } from "@/lib/api-utils";
import { listAllDevices } from "@/lib/store";
import { loadPrices } from "@/lib/prices";
import {
  deriveVerified,
  getActivePriceVersion,
  loadPriceTableRegistry,
  parsePriceCsv,
  persistPriceVersion,
  priceCoverage,
  savePriceTableRegistry,
  transitionPriceVersion,
  validatePriceRows,
  type PriceTableStatus,
} from "@/lib/price-versions";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { logger } from "@/lib/log";

export const dynamic = "force-dynamic";

function guard(req: Request) {
  const auth = requireAuth(req, ["admin"]);
  if ("response" in auth) return { response: auth.response };
  if (!isFeatureEnabled("priceVersions")) {
    return { response: err("Módulo de versões de preço desligado (FEATURE_PRICE_VERSIONS).", 503) };
  }
  return { user: auth.user };
}

export async function GET(req: Request) {
  const g = guard(req);
  if ("response" in g) return g.response;
  const registry = loadPriceTableRegistry();
  const active = getActivePriceVersion(registry);
  const coverage = priceCoverage(listAllDevices(), loadPrices());
  return ok({
    activeVersion: registry.activeVersion,
    verified: deriveVerified(active),
    versions: registry.versions.map((v) => ({ ...v, verified: deriveVerified(v) })),
    coverage,
  });
}

export async function POST(req: Request) {
  const g = guard(req);
  if ("response" in g) return g.response;
  const body = await readJsonBody<{
    action?: string;
    version?: string;
    source?: string;
    notes?: string;
    collectedBy?: string;
    csv?: string;
    to?: PriceTableStatus;
    reviewedBy?: string;
  }>(req);
  if (!body?.action) return err("Informe action: import ou transition.", 422);

  try {
    if (body.action === "transition") {
      if (!body.version || !body.to) return err("version e to são obrigatórios.", 422);
      const registry = loadPriceTableRegistry();
      const meta = registry.versions.find((v) => v.version === body.version);
      if (!meta) return err("Versão de tabela não encontrada.", 404);
      const next = transitionPriceVersion(meta, body.to, { reviewedBy: body.reviewedBy });
      const updated = {
        ...registry,
        versions: registry.versions.map((v) => (v.version === next.version ? next : v)),
      };
      // Publicar NÃO troca a ativa automaticamente: a troca é ato humano
      // separado (activeVersion), para não virar a chave por acidente.
      savePriceTableRegistry(updated);
      logger.info("price_version_transition", { version: next.version, to: next.status });
      return ok({ version: next, activeVersion: updated.activeVersion });
    }

    if (body.action === "import") {
      if (!body.version || !body.csv || !body.source) {
        return err("version, source (fonte da coleta) e csv são obrigatórios.", 422);
      }
      if (!/^[\w.-]+$/.test(body.version)) {
        return err("version inválida (use letras, números, ponto, hífen ou underscore).", 422);
      }
      const raw = parsePriceCsv(body.csv);
      const validation = validatePriceRows(raw, loadPrices().models);
      if (validation.errors.length > 0) {
        return err("CSV com erros — nada foi importado.", 422, {
          errors: validation.errors,
          warnings: validation.warnings,
        });
      }
      const registry = persistPriceVersion(
        {
          version: body.version,
          status: "DRAFT",
          source: body.source,
          file: "",
          collectedBy: body.collectedBy ?? g.user.email,
          reviewedBy: null,
          reviewedAt: null,
          notes: body.notes,
        },
        {
          version: body.version,
          source: body.source,
          verified: false,
          currency: "BRL",
          models: validation.entries,
        },
      );
      logger.info("price_version_imported", {
        version: body.version,
        entries: validation.entries.length,
        warnings: validation.warnings.length,
      });
      return ok(
        {
          version: registry.versions.find((v) => v.version === body.version),
          entries: validation.entries.length,
          warnings: validation.warnings,
        },
        201,
      );
    }

    return err("action desconhecida (use import ou transition).", 422);
  } catch (e) {
    return err(e instanceof Error ? e.message : "Erro nas versões de preço.", 422);
  }
}

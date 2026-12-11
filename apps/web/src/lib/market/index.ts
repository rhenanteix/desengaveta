// Orquestração do indexador: cache de snapshot (TTL 12h) → provedores
// (ML sempre; Serper se houver chave; catálogo homologado como fonte
// declarada) → persiste novo snapshot · falha total devolve o último
// snapshot com isStale (nunca quebra a experiência).
import {
  getMarketSnapshotRecord,
  saveMarketSnapshotRecord,
  type MarketSnapshotRecord,
  type MerchantListing,
} from "../store";
import { fetchMercadoLivre } from "./mercadolivre";
import { fetchSerperCompanies } from "./serper";
import { catalogCompanies } from "./catalog";
import { computeMarketStats } from "./stats";

export interface MarketOverview {
  stats: (MarketSnapshotRecord["stats"] & { rawSampleSize?: number }) | null;
  companies: MerchantListing[];
  sources: MarketSnapshotRecord["sources"];
  isStale: boolean;
  fromCache: boolean;
  updatedAt: string;
  query: string;
}

export interface MarketDeps {
  fetchMl?: typeof fetchMercadoLivre;
  fetchSerper?: typeof fetchSerperCompanies;
  apiKey?: string | null;
  ttlHours?: number;
  now?: () => Date;
}

function ttlMs(deps: MarketDeps): number {
  if (deps.ttlHours !== undefined) return deps.ttlHours * 3_600_000;
  const env = Number(process.env.MARKET_CACHE_TTL_HOURS);
  return (Number.isFinite(env) && env > 0 ? env : 12) * 3_600_000;
}

function sortCompanies(companies: MerchantListing[]): MerchantListing[] {
  return [...companies].sort((a, b) => {
    if (a.priceCents === null && b.priceCents === null) return a.companyName.localeCompare(b.companyName);
    if (a.priceCents === null) return 1;
    if (b.priceCents === null) return -1;
    return a.priceCents - b.priceCents;
  });
}

export function buildMarketQuery(brand: string, model: string, storageGb: number): string {
  return `${brand} ${model} ${storageGb}GB usado`.trim();
}

export function marketSnapshotKey(brand: string, model: string, storageGb: number): string {
  return `${brand}|${model}|${storageGb}`.toLowerCase();
}

/**
 * Retorna o panorama de mercado do modelo/capacidade ou null quando nem
 * cache nem provedores têm dados (a API cai para a base catalogada).
 */
export async function getMarketOverview(
  input: { brand: string; model: string; storageGb: number },
  deps: MarketDeps = {},
): Promise<MarketOverview | null> {
  const key = marketSnapshotKey(input.brand, input.model, input.storageGb);
  const query = buildMarketQuery(input.brand, input.model, input.storageGb);
  const now = (deps.now ?? (() => new Date()))();
  const existing = getMarketSnapshotRecord(key);

  if (existing && now.getTime() - new Date(existing.createdAt).getTime() < ttlMs(deps)) {
    return {
      stats: existing.stats,
      companies: sortCompanies(existing.companies),
      sources: existing.sources,
      isStale: false,
      fromCache: true,
      updatedAt: existing.createdAt,
      query: existing.query,
    };
  }

  const fetchMl = deps.fetchMl ?? fetchMercadoLivre;
  const fetchSerper = deps.fetchSerper ?? fetchSerperCompanies;
  const apiKey = deps.apiKey ?? process.env.SERPER_API_KEY ?? null;

  const [mlResult, serperResult] = await Promise.allSettled([
    fetchMl(query),
    apiKey ? fetchSerper(query, apiKey) : Promise.reject(new Error("SERPER_API_KEY ausente")),
  ]);

  const ml = mlResult.status === "fulfilled" ? mlResult.value : null;
  const serperCompanies =
    serperResult.status === "fulfilled" && serperResult.value.length > 0
      ? serperResult.value
      : null;
  const stats = ml ? computeMarketStats(ml.pricesCents) : null;

  if (stats && stats.sampleSize > 0) {
    const companies = sortCompanies([
      ...(serperCompanies ?? ml?.companies ?? []),
      ...(!serperCompanies ? catalogCompanies(query).filter((c) => c.companyName !== "Mercado Livre") : []),
    ]);
    const record = saveMarketSnapshotRecord({
      key,
      modelKey: key,
      capacityGb: input.storageGb,
      query,
      stats: {
        minCents: stats.minCents,
        medianCents: stats.medianCents,
        avgCents: stats.avgCents,
        maxCents: stats.maxCents,
        sampleSize: stats.sampleSize,
      },
      companies,
      sources: {
        mercadolivre: true,
        serper: Boolean(serperCompanies),
        catalog: !serperCompanies,
      },
      createdAt: now.toISOString(),
    });
    return {
      stats: { ...record.stats, rawSampleSize: stats.rawSampleSize },
      companies: record.companies,
      sources: record.sources,
      isStale: false,
      fromCache: false,
      updatedAt: record.createdAt,
      query,
    };
  }

  // Falha total dos provedores: último snapshot disponível, sinalizado.
  if (existing) {
    return {
      stats: existing.stats,
      companies: sortCompanies(existing.companies),
      sources: existing.sources,
      isStale: true,
      fromCache: true,
      updatedAt: existing.createdAt,
      query: existing.query,
    };
  }
  // Sem cache nem estatísticas: ainda entregamos as empresas conhecidas
  // (Serper, se respondeu, ou o catálogo homologado rotulado) com stats
  // null — a UI omite o termômetro e o índice ancora na tabela vigente.
  // Nada é salvo: snapshot cacheado exige estatísticas reais.
  return {
    stats: null,
    companies: sortCompanies(serperCompanies ?? catalogCompanies(query)),
    sources: {
      mercadolivre: false,
      serper: Boolean(serperCompanies),
      catalog: !serperCompanies,
    },
    isStale: false,
    fromCache: false,
    updatedAt: now.toISOString(),
    query,
  };
}

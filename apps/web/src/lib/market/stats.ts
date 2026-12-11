import type { MarketStats } from "../store";

// Estatística limpa de anúncios: filtro de ruído por título + outliers IQR.
const NOISE_RE =
  /sucata|retirada de pe[çc]as|n[ãa]o liga|tela quebrada|trincad[oa]|caixa vazia|capinha|pel[íi]cula|carregador|bloqueado|somente capa|apenas vidro/i;

export function isNoiseTitle(title: string): boolean {
  return NOISE_RE.test(title.normalize("NFD").replace(/[\u0300-\u036f]/g, ""));
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = (sorted.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return sorted[lo];
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
}

export function medianOf(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return percentile(sorted, 0.5);
}

/** Remove outliers pelo Intervalo Interquartil (1,5×IQR). */
export function filterOutliersIQR(values: number[]): number[] {
  if (values.length < 4) return [...values];
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = percentile(sorted, 0.25);
  const q3 = percentile(sorted, 0.75);
  const iqr = q3 - q1;
  if (iqr <= 0) return sorted;
  const lo = q1 - 1.5 * iqr;
  const hi = q3 + 1.5 * iqr;
  const kept = sorted.filter((v) => v >= lo && v <= hi);
  return kept.length >= 2 ? kept : sorted;
}

export function computeMarketStats(pricesCents: number[]): (MarketStats & { rawSampleSize: number }) | null {
  const clean = pricesCents.filter((p) => Number.isFinite(p) && p > 0);
  if (clean.length === 0) return null;
  const kept = filterOutliersIQR(clean);
  const sorted = [...kept].sort((a, b) => a - b);
  return {
    minCents: sorted[0],
    medianCents: Math.round(percentile(sorted, 0.5)),
    avgCents: Math.round(kept.reduce((s, p) => s + p, 0) / kept.length),
    maxCents: sorted[sorted.length - 1],
    sampleSize: kept.length,
    rawSampleSize: clean.length,
  };
}

/** Parse de preço textual BR ("R$ 1.899,00" / "1899.90") para centavos. */
export function parseBrlToCents(raw: string | number | null | undefined): number | null {
  if (raw === null || raw === undefined) return null;
  if (typeof raw === "number") return Number.isFinite(raw) ? Math.round(raw * 100) : null;
  const normalized = raw
    .replace(/[^\d.,]/g, "")
    .replace(/\.(?=\d{3}(\D|$))/g, "")
    .replace(",", ".");
  const value = Number(normalized);
  return Number.isFinite(value) && value > 0 ? Math.round(value * 100) : null;
}

export function domainOf(urlOrHost: string): string {
  try {
    return new URL(urlOrHost.startsWith("http") ? urlOrHost : `https://${urlOrHost}`).hostname.replace(/^www\./, "");
  } catch {
    return urlOrHost.replace(/^www\./, "").split("/")[0];
  }
}

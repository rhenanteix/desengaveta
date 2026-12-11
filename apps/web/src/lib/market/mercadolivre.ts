import type { MerchantListing } from "../store";
import { isNoiseTitle } from "./stats";

export const MARKET_TIMEOUT_MS = 6000;

export async function fetchWithTimeout(
  url: string,
  init: RequestInit,
  timeoutMs = MARKET_TIMEOUT_MS,
  fetchImpl: typeof fetch = fetch,
): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetchImpl(url, { ...init, signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

interface MlSearchItem {
  title?: string;
  price?: number;
  condition?: string;
  permalink?: string;
  seller?: { nickname?: string };
}

/**
 * Provider 1 — Mercado Livre Public Search (sem chave).
 * Retorna preços (centavos, já sem ruído de título) e empresas anunciantes.
 * Retry único em falha de rede/5xx; timeout de 6s por tentativa.
 */
export async function fetchMercadoLivre(
  query: string,
  fetchImpl: typeof fetch = fetch,
): Promise<{ pricesCents: number[]; companies: MerchantListing[] }> {
  const url = `https://api.mercadolibre.com/sites/MLB/search?q=${encodeURIComponent(query)}&condition=used&limit=50`;
  let lastError: unknown;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetchWithTimeout(
        url,
        {
          headers: {
            Accept: "application/json",
            "User-Agent": "Desengaveta-Indexador/1.0",
            // O search público do ML passou a exigir token em muitas redes;
            // com ML_ACCESS_TOKEN configurada, autenticamos a chamada.
            ...(process.env.ML_ACCESS_TOKEN
              ? { Authorization: `Bearer ${process.env.ML_ACCESS_TOKEN}` }
              : {}),
          },
        },
        MARKET_TIMEOUT_MS,
        fetchImpl,
      );
      if (!res.ok && res.status < 500) throw new Error(`ML HTTP ${res.status}`);
      if (!res.ok) throw new Error(`ML HTTP ${res.status}`);
      const data = (await res.json()) as { results?: MlSearchItem[] };
      const pricesCents: number[] = [];
      const companies: MerchantListing[] = [];
      for (const item of data.results ?? []) {
        const title = item.title ?? "";
        if (!title || isNoiseTitle(title)) continue;
        const cents =
          typeof item.price === "number" && item.price > 0 ? Math.round(item.price * 100) : null;
        if (cents) pricesCents.push(cents);
        if (item.permalink) {
          companies.push({
            companyName: item.seller?.nickname ?? "Mercado Livre",
            listingTitle: title,
            priceCents: cents,
            condition: "Seminovo/Recondicionado",
            url: item.permalink,
            logoDomain: "mercadolivre.com.br",
            source: "mercadolivre",
          });
        }
      }
      return { pricesCents, companies };
    } catch (e) {
      lastError = e;
      if (attempt === 0) await new Promise((r) => setTimeout(r, 300));
    }
  }
  throw lastError instanceof Error ? lastError : new Error("Mercado Livre indisponível");
}

import type { MerchantListing } from "../store";
import { fetchWithTimeout } from "./mercadolivre";
import { domainOf, parseBrlToCents } from "./stats";

interface SerperItem {
  title?: string;
  price?: string | number;
  source?: string;
  link?: string;
  condition?: string;
}

const USED_RE = /recondicionado|seminovo|usado|pre-owned|refurbished/i;

/** Provider 2 — Serper.dev Google Shopping (requer SERPER_API_KEY). */
export async function fetchSerperCompanies(
  query: string,
  apiKey: string,
  fetchImpl: typeof fetch = fetch,
): Promise<MerchantListing[]> {
  const res = await fetchWithTimeout(
    "https://google.serper.dev/shopping",
    {
      method: "POST",
      headers: { "Content-Type": "application/json", "X-API-KEY": apiKey },
      body: JSON.stringify({ q: query, gl: "br", hl: "pt-br", num: 20 }),
    },
    6000,
    fetchImpl,
  );
  if (!res.ok) throw new Error(`Serper HTTP ${res.status}`);
  const data = (await res.json()) as { shopping?: SerperItem[] };
  const companies: MerchantListing[] = [];
  for (const item of data.shopping ?? []) {
    const url = item.link ?? "";
    if (!url || !item.title) continue;
    const haystack = `${item.condition ?? ""} ${item.title}`;
    companies.push({
      companyName: item.source ?? domainOf(url),
      listingTitle: item.title,
      priceCents: parseBrlToCents(item.price),
      condition: USED_RE.test(haystack) ? "Seminovo/Recondicionado" : "Novo",
      url,
      logoDomain: domainOf(url),
      source: "serper",
    });
  }
  return companies;
}

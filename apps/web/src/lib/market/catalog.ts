import type { MerchantListing } from "../store";

// Canais homologados de referência (fallback declarado quando não há
// SERPER_API_KEY): nomes/domínios públicos; preço é SEMPRE null — a UI
// rotula como "consulte o preço na loja" (nunca fingimos dado real).
const CHANNELS: { name: string; domain: string; search: (q: string) => string }[] = [
  { name: "Mercado Livre", domain: "mercadolivre.com.br", search: (q) => `https://www.mercadolivre.com.br/busca?q=${encodeURIComponent(q)}` },
  { name: "Trocafone", domain: "trocafone.com.br", search: (q) => `https://www.trocafone.com.br/busca?q=${encodeURIComponent(q)}` },
  { name: "Amazon Brasil", domain: "amazon.com.br", search: (q) => `https://www.amazon.com.br/s?k=${encodeURIComponent(q)}` },
  { name: "Magalu", domain: "magazineluiza.com.br", search: (q) => `https://www.magazineluiza.com.br/busca?q=${encodeURIComponent(q)}` },
  { name: "Casas Bahia", domain: "casasbahia.com.br", search: (q) => `https://www.casasbahia.com.br/busca?q=${encodeURIComponent(q)}` },
  { name: "iPlace", domain: "iplace.com.br", search: (q) => `https://www.iplace.com.br/busca?q=${encodeURIComponent(q)}` },
];

export function catalogCompanies(query: string): MerchantListing[] {
  return CHANNELS.map((c) => ({
    companyName: c.name,
    listingTitle: `${query} — consulte na loja`,
    priceCents: null,
    condition: "Seminovo/Recondicionado",
    url: c.search(query),
    logoDomain: c.domain,
    source: "catalog" as const,
  }));
}

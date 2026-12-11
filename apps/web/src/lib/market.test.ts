// Market intelligence: blacklist de ruído, IQR, parse BR e a semântica do
// cache (fresco 12h → provedores; falha → snapshot stale; sem dados → null).
// Provedores são injetados — nenhum teste toca a rede.
import { describe, it, expect, beforeEach, vi } from "vitest";
import {
  computeMarketStats,
  filterOutliersIQR,
  isNoiseTitle,
  parseBrlToCents,
} from "./market/stats";
import { getMarketOverview } from "./market";
import { resetStore, type MerchantListing } from "./store";

describe("filtro de ruído e estatísticas", () => {
  it("rejeita anúncios de sucata/acessórios/peças", () => {
    for (const t of [
      "iPhone 12 sucata para peças",
      "Tela quebrada iPhone 13",
      "Capinha Galaxy A54",
      "Película iPhone 12",
      "Carregador turbo USB-C",
      "Aparelho bloqueado iCloud",
      "Caixa vazia iPhone 13",
      "Não liga — Samsung S22",
    ]) {
      expect(isNoiseTitle(t), t).toBe(true);
    }
    expect(isNoiseTitle("iPhone 13 128GB seminovo com garantia")).toBe(false);
  });

  it("IQR remove outliers sem tocar o miolo", () => {
    const prices = [1000, 1100, 1150, 1200, 1250, 1300, 1350, 1400, 99999];
    const kept = filterOutliersIQR(prices);
    expect(kept).not.toContain(99999);
    expect(kept.length).toBeGreaterThanOrEqual(7);
  });

  it("computeMarketStats produz min/mediana/média/max coerentes", () => {
    const s = computeMarketStats([100_000, 110_000, 120_000, 130_000, 140_000]);
    expect(s).not.toBeNull();
    expect(s!.minCents).toBe(100_000);
    expect(s!.medianCents).toBe(120_000);
    expect(s!.maxCents).toBe(140_000);
    expect(s!.sampleSize).toBe(5);
  });

  it("parseia preços BR com milhar e vírgula", () => {
    expect(parseBrlToCents("R$ 1.899,00")).toBe(189_900);
    expect(parseBrlToCents("R$ 899")).toBe(89_900);
    expect(parseBrlToCents(1299.9)).toBe(129_990);
    expect(parseBrlToCents("consulte")).toBeNull();
  });
});

const ML_OK = async () => ({
  pricesCents: [180_000, 190_000, 200_000, 210_000, 220_000],
  companies: [
    {
      companyName: "LojaML", listingTitle: "iPhone 13 usado", priceCents: 190_000,
      condition: "Seminovo/Recondicionado", url: "https://example.com/a",
      logoDomain: "example.com", source: "mercadolivre",
    } satisfies MerchantListing,
  ],
});

const NO_SERPER = { apiKey: null as string | null };

describe("cache de snapshot (getMarketOverview)", () => {
  beforeEach(() => resetStore());

  it("busca nos provedores, salva e devolve fresco; 2ª chamada usa cache (sem refetch)", async () => {
    const fetchMl = vi.fn(ML_OK);
    const a = await getMarketOverview(
      { brand: "Apple", model: "iPhone 13", storageGb: 128 },
      { fetchMl, ...NO_SERPER },
    );
    expect(a?.isStale).toBe(false);
    expect(a?.stats?.medianCents).toBe(200_000);
    expect(a?.sources.mercadolivre).toBe(true);
    expect(a?.sources.catalog).toBe(true); // sem Serper: catálogo declarado
    const b = await getMarketOverview(
      { brand: "Apple", model: "iPhone 13", storageGb: 128 },
      { fetchMl, ...NO_SERPER },
    );
    expect(fetchMl).toHaveBeenCalledTimes(1);
    expect(b?.fromCache).toBe(true);
    expect(b?.isStale).toBe(false);
  });

  it("snapshot expirado + provedores falhando → último snapshot com isStale", async () => {
    const now = new Date("2026-12-11T10:00:00Z");
    await getMarketOverview(
      { brand: "Apple", model: "iPhone 13", storageGb: 128 },
      { fetchMl: ML_OK, ...NO_SERPER, now: () => now },
    );
    const later = new Date("2026-12-12T10:00:00Z"); // +24h > TTL 12h
    const failing = async () => { throw new Error("rede fora"); };
    const stale = await getMarketOverview(
      { brand: "Apple", model: "iPhone 13", storageGb: 128 },
      { fetchMl: failing, ...NO_SERPER, now: () => later },
    );
    expect(stale?.isStale).toBe(true);
    expect(stale?.stats?.medianCents).toBe(200_000);
  });

  it("sem cache e sem provedores → stats null + empresas do catálogo homologado (rotuladas)", async () => {
    const failing = async () => { throw new Error("rede fora"); };
    const out = await getMarketOverview(
      { brand: "Apple", model: "iPhone 13", storageGb: 128 },
      { fetchMl: failing, ...NO_SERPER },
    );
    expect(out).not.toBeNull();
    expect(out!.stats).toBeNull();
    expect(out!.sources.catalog).toBe(true);
    expect(out!.companies.length).toBeGreaterThan(0);
    expect(out!.companies.every((c) => c.priceCents === null && c.source === "catalog")).toBe(true);
  });

  it("Serper presente substitui o catálogo como fonte de empresas", async () => {
    const serper = async (): Promise<MerchantListing[]> => [
      {
        companyName: "Trocafone", listingTitle: "iPhone 13 recondicionado", priceCents: 195_000,
        condition: "Seminovo/Recondicionado", url: "https://example.com/b",
        logoDomain: "trocafone.com.br", source: "serper",
      },
    ];
    const out = await getMarketOverview(
      { brand: "Apple", model: "iPhone 13", storageGb: 128 },
      { fetchMl: ML_OK, fetchSerper: serper, apiKey: "test-key" },
    );
    expect(out?.sources.serper).toBe(true);
    expect(out?.sources.catalog).toBe(false);
    expect(out?.companies[0].companyName).toBe("Trocafone");
  });
});

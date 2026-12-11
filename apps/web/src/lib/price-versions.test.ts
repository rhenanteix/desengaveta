// Fase 3.2: flag derivada, transições de versão, validação de CSV,
// diff entre versões e cobertura. Nada aqui usa preço real.
import { describe, it, expect } from "vitest";
import {
  deriveVerified,
  diffPriceTables,
  parsePriceCsv,
  priceCoverage,
  transitionPriceVersion,
  validatePriceRows,
  type PriceTableVersionMeta,
} from "./price-versions";
import type { PriceModel } from "./prices";

const meta = (over: Partial<PriceTableVersionMeta> = {}): PriceTableVersionMeta => ({
  version: "v-test",
  status: "DRAFT",
  source: "coleta manual",
  file: "price-tables/v-test.json",
  collectedBy: "pessoa@exemplo.com",
  reviewedBy: null,
  reviewedAt: null,
  ...over,
});

describe("deriveVerified (flag derivada)", () => {
  it("PUBLISHED + revisor + sem kill-switch => true", () => {
    expect(
      deriveVerified(meta({ status: "PUBLISHED", reviewedBy: "revisora@exemplo.com" }), undefined),
    ).toBe(true);
    expect(
      deriveVerified(meta({ status: "PUBLISHED", reviewedBy: "revisora@exemplo.com" }), "true"),
    ).toBe(true);
  });
  it("DRAFT/IN_REVIEW, sem revisor, ou kill-switch false => false", () => {
    expect(deriveVerified(meta({ status: "DRAFT", reviewedBy: "x@exemplo.com" }), undefined)).toBe(
      false,
    );
    expect(
      deriveVerified(meta({ status: "IN_REVIEW", reviewedBy: "x@exemplo.com" }), undefined),
    ).toBe(false);
    expect(deriveVerified(meta({ status: "PUBLISHED", reviewedBy: null }), undefined)).toBe(false);
    expect(
      deriveVerified(meta({ status: "PUBLISHED", reviewedBy: "x@exemplo.com" }), "false"),
    ).toBe(false);
    expect(deriveVerified(undefined, undefined)).toBe(false);
  });
});

describe("transitionPriceVersion", () => {
  it("segue DRAFT -> IN_REVIEW -> PUBLISHED -> ARCHIVED", () => {
    const a = transitionPriceVersion(meta(), "IN_REVIEW");
    expect(a.status).toBe("IN_REVIEW");
    const b = transitionPriceVersion(a, "PUBLISHED", {
      reviewedBy: "rev@exemplo.com",
      now: "2026-12-11T00:00:00Z",
    });
    expect(b.status).toBe("PUBLISHED");
    expect(b.reviewedBy).toBe("rev@exemplo.com");
    expect(b.reviewedAt).toBe("2026-12-11T00:00:00Z");
    expect(transitionPriceVersion(b, "ARCHIVED").status).toBe("ARCHIVED");
  });
  it("publicar sem revisor é recusado; pular etapas é recusado", () => {
    const inReview = transitionPriceVersion(meta(), "IN_REVIEW");
    expect(() => transitionPriceVersion(inReview, "PUBLISHED")).toThrow(/revisor/);
    expect(() =>
      transitionPriceVersion(meta(), "PUBLISHED", { reviewedBy: "r@exemplo.com" }),
    ).toThrow(/inválida/);
  });
});

const catalog: PriceModel[] = [
  {
    brand: "Apple",
    model: "iPhone 13",
    storage_gb: 128,
    resale_expected_brl: { G1: 2600, G2: 2290, G3: 1920, G4: 1510, G5: 990 },
  },
  {
    brand: "Samsung",
    model: "Galaxy S22",
    storage_gb: 128,
    resale_expected_brl: { G1: 1800, G2: 1580, G3: 1330, G4: 1040, G5: 680 },
  },
];

describe("validatePriceRows", () => {
  it("aceita linha válida e gera entradas", () => {
    const rows = parsePriceCsv(
      "brand,model,storage_gb,G1,G2,G3,G4,G5,source,collected_by\nApple,iPhone 13,128,2550,2250,1900,1500,980,manual,coleta@exemplo.com\n",
    );
    const r = validatePriceRows(rows, catalog);
    expect(r.errors).toEqual([]);
    expect(r.entries).toHaveLength(1);
    expect(r.entries[0].resale_expected_brl.G1).toBe(2550);
    expect(r.warnings.some((w) => w.code === "gap")).toBe(true); // falta Galaxy S22
  });

  it("rejeita duplicado, modelo fora do catálogo e preço inválido", () => {
    const rows = parsePriceCsv(
      [
        "brand,model,storage_gb,G1,G2,G3,G4,G5",
        "Apple,iPhone 13,128,2600,2290,1920,1510,990",
        "Apple,iPhone 13,128,2600,2290,1920,1510,990",
        "Apple,iPhone 99,128,100,90,80,70,60",
        "Samsung,Galaxy S22,128,-5,1580,1330,1040,680",
      ].join("\n"),
    );
    const r = validatePriceRows(rows, catalog);
    const codes = r.errors.map((e) => e.code);
    expect(codes).toContain("duplicate");
    expect(codes).toContain("unknown-model");
    expect(codes).toContain("invalid-price");
    expect(r.entries).toHaveLength(1);
  });

  it("avisa outlier e não-monotonicidade sem corrigir automaticamente", () => {
    const rows = parsePriceCsv(
      "brand,model,storage_gb,G1,G2,G3,G4,G5\nApple,iPhone 13,128,9000,100,1900,1500,980\n",
    );
    const r = validatePriceRows(rows, catalog);
    expect(r.warnings.map((w) => w.code)).toContain("outlier");
    expect(r.warnings.map((w) => w.code)).toContain("non-monotonic");
    expect(r.entries[0].resale_expected_brl.G1).toBe(9000); // preservado p/ revisão
  });
});

describe("diffPriceTables e priceCoverage", () => {
  it("diff mostra added/removed/changed com delta %", () => {
    const a: PriceModel[] = [catalog[0]];
    const b: PriceModel[] = [
      { ...catalog[0], resale_expected_brl: { ...catalog[0].resale_expected_brl, G2: 1145 } },
      catalog[1],
    ];
    const d = diffPriceTables(a, b);
    expect(d.added).toEqual(["Samsung Galaxy S22 128GB"]);
    expect(d.removed).toEqual([]);
    expect(d.changed).toHaveLength(1);
    expect(d.changed[0].grade).toBe("G2");
    expect(d.changed[0].deltaPct).toBeCloseTo(-50, 1);
  });

  it("coverage conta aparelhos com e sem preço", () => {
    const prices = {
      version: "t",
      source: "s",
      verified: false,
      currency: "BRL" as const,
      models: catalog,
    };
    const cov = priceCoverage(
      [
        { brand: "Apple", model: "iPhone 13", storageGb: 128 },
        { brand: "Apple", model: "iPhone 13", storageGb: 128 },
        { brand: "Apple", model: "iPhone 99", storageGb: 128 },
      ],
      prices,
    );
    expect(cov.totalDevices).toBe(3);
    expect(cov.covered).toBe(2);
    expect(cov.coveragePct).toBeCloseTo(66.7, 1);
    expect(cov.uncoveredLabels).toEqual(["Apple iPhone 99 128GB"]);
    expect(priceCoverage([], prices).coveragePct).toBeNull();
  });
});

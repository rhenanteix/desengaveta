import { describe, expect, it } from "vitest";
import {
  ModelWithoutPriceError,
  applyPriceLock,
  diffDeclaredVsInspected,
  gradeFromAnswers,
  quote,
  type PricingConfig,
  type PriceTable,
  type QuoteInput,
} from "./index";
import { loadSampleData } from "./sample-data";

const { prices, config } = loadSampleData();

function input(overrides: Partial<QuoteInput> = {}): QuoteInput {
  return {
    brand: "Apple",
    model: "iPhone 13",
    storageGb: 128,
    acquiredYear: 2024,
    asOfYear: 2024,
    answers: { screen: "perfect", body: "perfect", battery: "excellent", functional: "all_working" },
    ...overrides,
  };
}

describe("loadSampleData", () => {
  it("carrega 8 modelos de exemplo, não verificados", () => {
    expect(prices.models).toHaveLength(8);
    expect(prices.verified).toBe(false);
    expect(prices.source).toBe("sample");
    expect(config.version).toBe("0.1.0");
  });
});

describe("gradeFromAnswers", () => {
  it("a pior área domina", () => {
    expect(gradeFromAnswers({ screen: "perfect", battery: "excellent" })).toBe("G1");
    expect(gradeFromAnswers({ screen: "cracked", battery: "excellent" })).toBe("G4");
    expect(gradeFromAnswers({ screen: "broken", battery: "degraded" })).toBe("G5");
  });

  it("saúde numérica da bateria mapeia para grade", () => {
    expect(gradeFromAnswers({ batteryHealth: 95 })).toBe("G1");
    expect(gradeFromAnswers({ batteryHealth: 85 })).toBe("G2");
    expect(gradeFromAnswers({ batteryHealth: 65 })).toBe("G4");
    expect(gradeFromAnswers({ batteryHealth: 40 })).toBe("G5");
  });

  it("sem respostas reconhecidas assume G3", () => {
    expect(gradeFromAnswers({})).toBe("G3");
    expect(gradeFromAnswers({ cor: "azul" })).toBe("G3");
  });
});

describe("quote", () => {
  it("devolve faixa e cascata coerentes", () => {
    const result = quote(input(), prices, config);
    expect(result.currency).toBe("BRL");
    expect(result.grade).toBe("G1");
    expect(result.verified).toBe(false);
    expect(result.min).toBeLessThanOrEqual(result.expected);
    expect(result.expected).toBeLessThanOrEqual(result.max);
    expect(result.expected).toBe(result.breakdown.offered);
  });

  it("a cascata soma: resale - custos = offered (acima do piso)", () => {
    const result = quote(input(), prices, config);
    const b = result.breakdown;
    const sum = b.resaleExpected - b.logistics - b.expectedRepair - b.warranty - b.taxes - b.margin;
    expect(b.offered).toBeCloseTo(Math.max(config.floorBrl, Math.round(sum * 100) / 100), 2);
  });

  it("monotonicidade: estado pior nunca aumenta o preço", () => {
    const states: Record<string, string>[] = [
      { screen: "perfect", battery: "excellent", functional: "all_working" },
      { screen: "light_scratches", battery: "good", functional: "all_working" },
      { screen: "visible_scratches", battery: "fair", functional: "one_feature_fault" },
      { screen: "cracked", battery: "degraded", functional: "multiple_faults" },
      { screen: "broken", battery: "swollen_or_dead", functional: "not_working" },
    ];
    const expected = states.map((answers) => quote(input({ answers }), prices, config).expected);
    for (let i = 1; i < expected.length; i++) {
      expect(expected[i]!).toBeLessThanOrEqual(expected[i - 1]!);
    }
    // E a grade piora ao longo da sequência.
    const grades = states.map((answers) => quote(input({ answers }), prices, config).grade);
    expect(grades).toEqual(["G1", "G2", "G3", "G4", "G5"]);
  });

  it("depreciação por idade reduz o valor de revenda", () => {
    const novo = quote(input({ acquiredYear: 2024 }), prices, config);
    const velho = quote(input({ acquiredYear: 2021 }), prices, config);
    expect(velho.breakdown.resaleExpected).toBeLessThan(novo.breakdown.resaleExpected);
  });

  it("defeitos entram no reparo esperado", () => {
    const result = quote(input({ answers: { screen: "cracked", battery: "degraded" } }), prices, config);
    expect(result.breakdown.expectedRepair).toBe(
      config.repairCostByDefect.screen_cracked + config.repairCostByDefect.battery_degraded,
    );
  });

  it("piso de oferta: aparelho muito ruim nunca fica abaixo do piso", () => {
    const cheap: PriceTable = {
      ...prices,
      models: [{ brand: "Test", model: "Barato", storage_gb: 64, resale_expected_brl: { G1: 60, G2: 55, G3: 50, G4: 45, G5: 40 } }],
    };
    const result = quote(
      { brand: "Test", model: "Barato", storageGb: 64, asOfYear: 2024, answers: { screen: "broken" } },
      cheap,
      config,
    );
    expect(result.expected).toBeGreaterThanOrEqual(config.floorBrl);
  });

  it("modelo sem preço lança ModelWithoutPriceError tipado", () => {
    expect(() => quote(input({ model: "Telefone Inexistente" }), prices, config)).toThrow(ModelWithoutPriceError);
    try {
      quote(input({ model: "Telefone Inexistente" }), prices, config);
    } catch (error) {
      expect(error).toBeInstanceOf(ModelWithoutPriceError);
      expect((error as ModelWithoutPriceError).code).toBe("MODEL_WITHOUT_PRICE");
    }
  });

  it("é determinística: duas chamadas iguais devolvem o mesmo resultado", () => {
    expect(quote(input(), prices, config)).toEqual(quote(input(), prices, config));
  });
});

describe("diffDeclaredVsInspected", () => {
  it("sem divergência, desconto zero", () => {
    const diff = diffDeclaredVsInspected({ screen: "perfect" }, { screen: "perfect" }, config);
    expect(diff.totalDiscount).toBe(0);
    expect(diff.perCriterion[0]?.deltaBrl).toBe(0);
  });

  it("pior constatado gera desconto tabelado por critério", () => {
    const diff = diffDeclaredVsInspected(
      { screen: "perfect", battery: "excellent" },
      { screen: "cracked", battery: "degraded" },
      config,
    );
    expect(diff.totalDiscount).toBe(
      config.repairCostByDefect.screen_cracked + config.repairCostByDefect.battery_degraded,
    );
    expect(diff.perCriterion).toHaveLength(2);
  });

  it("constatado melhor que o declarado não gera desconto negativo", () => {
    const diff = diffDeclaredVsInspected({ screen: "cracked" }, { screen: "perfect" }, config);
    expect(diff.totalDiscount).toBe(0);
  });

  it("sem config, compara as grades mas o desconto é R$ 0", () => {
    const diff = diffDeclaredVsInspected({ screen: "perfect" }, { screen: "cracked" });
    expect(diff.perCriterion).toHaveLength(1);
    expect(diff.diffs).toBe(diff.perCriterion); // alias
    expect(diff.perCriterion[0]?.declaredGrade).toBe("G1");
    expect(diff.perCriterion[0]?.inspectedGrade).toBe("G4");
    expect(diff.totalDiscount).toBe(0);
    expect(diff.perCriterion[0]?.reason).toContain("sem configuração de precificação");
  });
});

describe("applyPriceLock", () => {
  const inspected = quote(input({ answers: { screen: "perfect" } }), prices, config);

  it("igual ao declarado: preço TRAVADO no pré-aceito", () => {
    const result = applyPriceLock(2000, inspected, "G1", "G1", config);
    expect(result).toEqual({
      finalPrice: 2000,
      locked: true,
      reason: expect.stringContaining("travado"),
    });
  });

  it("melhor que o declarado: preço TRAVADO (nunca reduz)", () => {
    const result = applyPriceLock(1800, inspected, "G3", "G1", config);
    expect(result.locked).toBe(true);
    expect(result.finalPrice).toBe(1800);
  });

  it("pior que o declarado: ajusta para a cotação da vistoria", () => {
    const worse = quote(input({ answers: { screen: "cracked", battery: "degraded" } }), prices, config);
    const result = applyPriceLock(2000, worse, "G1", "G4", config);
    expect(result.locked).toBe(false);
    expect(result.finalPrice).toBe(worse.expected);
    expect(result.finalPrice).toBeLessThan(2000);
  });

  it("pior que o declarado, mas nunca abaixo do piso nem acima do pré-aceito", () => {
    const tiny: PricingConfig = { ...config, floorBrl: 500 };
    const result = applyPriceLock(2000, inspected, "G1", "G5", tiny);
    expect(result.locked).toBe(false);
    expect(result.finalPrice).toBeGreaterThanOrEqual(500);
    expect(result.finalPrice).toBeLessThanOrEqual(2000);
    // A cotação da vistoria (G1) vale mais que o pré-aceito, então trava no pré-aceito.
    expect(result.finalPrice).toBe(2000);
  });

  it("piso aplicado quando a cotação da vistoria fica abaixo dele", () => {
    const cheap: PriceTable = {
      ...prices,
      models: [{ brand: "Test", model: "Barato", storage_gb: 64, resale_expected_brl: { G1: 60, G2: 55, G3: 50, G4: 45, G5: 40 } }],
    };
    const bad = quote(
      { brand: "Test", model: "Barato", storageGb: 64, asOfYear: 2024, answers: { screen: "broken" } },
      cheap,
      config,
    );
    const result = applyPriceLock(1000, bad, "G1", "G5", config);
    expect(result.locked).toBe(false);
    expect(result.finalPrice).toBe(config.floorBrl);
  });
});

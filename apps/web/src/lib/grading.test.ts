// Motor de grading (T/C, reasons, bateria %) e conta aberta: âncoras,
// deduções itemizadas e soma conferindo centavo a centavo.
import { describe, it, expect } from "vitest";
import {
  analyzeImei,
  batteryOptionFromPct,
  calculateGrading,
  calculateOpenValuation,
  type DeviceConditions,
} from "./grading";
import { loadPricingConfig } from "./prices";
import type { MarketStats } from "./store";

const BASE: DeviceConditions = {
  screen: "perfect", body: "perfect", edges: "perfect", cameras: "perfect",
  battery: "excellent", functions: "all_working", accessories: "complete",
  replacedParts: "none", liquidDamage: "none", imeiStatus: "clean",
  locks: { icloud: false, google: false, mdm: false },
};

describe("calculateGrading", () => {
  it("aparelho impecável é G1/T1/C1", () => {
    const g = calculateGrading(BASE);
    expect(g.grade).toBe("G1");
    expect(g.technicalScore).toBe("T1");
    expect(g.cosmeticScore).toBe("C1");
  });

  it("pior subcritério domina: tela trincada impõe G4 mesmo com resto G1", () => {
    const g = calculateGrading({ ...BASE, screen: "cracked" });
    expect(g.grade).toBe("G4");
    expect(g.reasons.join(" ")).toMatch(/Tela/);
  });

  it("bloqueio iCloud é G5/T4 com reason explícito", () => {
    const g = calculateGrading({ ...BASE, locks: { icloud: true, google: false, mdm: false } });
    expect(g.grade).toBe("G5");
    expect(g.technicalScore).toBe("T4");
    expect(g.reasons.join(" ")).toMatch(/iCloud/);
  });

  it("saúde de bateria medida sobrepõe o qualitativo (limiares da Spec)", () => {
    expect(batteryOptionFromPct(95)).toBe("excellent");
    expect(batteryOptionFromPct(85)).toBe("good");
    expect(batteryOptionFromPct(72)).toBe("fair");
    expect(batteryOptionFromPct(60)).toBe("degraded");
    expect(batteryOptionFromPct(30)).toBe("swollen_or_dead");
    const g = calculateGrading({ ...BASE, batteryPct: 62 });
    expect(g.grade).toBe("G4");
    expect(g.reasons.join(" ")).toMatch(/Bateria 62%/);
  });

  it("cosmético ruim sem falha técnica: C sobe, T fica", () => {
    const g = calculateGrading({ ...BASE, body: "damaged", edges: "damaged" });
    expect(g.grade).toBe("G5");
    expect(g.cosmeticScore).toBe("C4");
    expect(g.technicalScore).toBe("T1");
  });
});

describe("calculateOpenValuation", () => {
  const config = loadPricingConfig();
  const stats: MarketStats = {
    minCents: 150_000, medianCents: 200_000, avgCents: 205_000, maxCents: 260_000, sampleSize: 32,
  };

  it("âncora é a mediana limpa; breakdown soma exatamente o estimado", () => {
    const grading = calculateGrading({ ...BASE, battery: "good" });
    const v = calculateOpenValuation({
      marketStats: stats, catalogBaseG1Cents: 260_000,
      grading, conditions: { ...BASE, battery: "good" }, config,
    });
    expect(v.anchorCents).toBe(200_000);
    expect(v.anchorSource).toMatch(/Mediana limpa/);
    const sum = v.breakdown.reduce((s, l) => s + l.amountCents, 0);
    expect(sum).toBe(v.estimatedCents);
    expect(v.minCents).toBeLessThan(v.estimatedCents);
    expect(v.maxCents).toBeGreaterThan(v.estimatedCents);
  });

  it("sem mercado, ancora na base G1 catalogada; deduções nomeadas aparecem", () => {
    const cond: DeviceConditions = {
      ...BASE, screen: "cracked", batteryPct: 65,
      locks: { icloud: false, google: false, mdm: false },
    };
    const grading = calculateGrading(cond);
    const v = calculateOpenValuation({
      marketStats: null, catalogBaseG1Cents: 260_000,
      grading, conditions: cond, config,
    });
    expect(v.anchorSource).toMatch(/Base G1/);
    const labels = v.breakdown.map((l) => l.label).join(" | ");
    expect(labels).toMatch(/Fator do grade G4/);
    expect(labels).toMatch(/Bateria abaixo de 80% \(65%\)/);
    expect(labels).toMatch(/Bateria abaixo de 70% \(65%\)/);
    expect(labels).toMatch(/Tela trincada/);
    expect(labels).toMatch(/Logística/);
    expect(v.breakdown.reduce((s, l) => s + l.amountCents, 0)).toBe(v.estimatedCents);
  });

  it("respeita o piso da configuração", () => {
    const grading = calculateGrading({ ...BASE, screen: "broken", batteryPct: 10 });
    const v = calculateOpenValuation({
      marketStats: null, catalogBaseG1Cents: 5_000,
      grading, conditions: { ...BASE, screen: "broken", batteryPct: 10 }, config,
    });
    expect(v.estimatedCents).toBeGreaterThanOrEqual(config.floorBrl * 100);
  });
});

describe("analyzeImei", () => {
  it("valida Luhn e extrai o TAC", () => {
    const ok = analyzeImei("490154203237518");
    expect(ok).toMatchObject({ validLength: true, luhnValid: true, tac: "49015420" });
    const bad = analyzeImei("490154203237510");
    expect(bad.luhnValid).toBe(false);
  });
});

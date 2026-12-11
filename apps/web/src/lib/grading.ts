// Motor de grading determinístico + conta aberta do simulador.
// Puro e client-safe (só tipos + Spec): a mesma função roda no navegador
// (prévia ao vivo do Passo 2) e no servidor (resultado final do Passo 3).
import { GRADING_CRITERIA, gradeForOption, type Grade, type GradingArea } from "@desengaveta/spec";
import type { PricingConfig } from "./prices";
import type { MarketStats } from "./store";

export interface DeviceConditions {
  screen: string;
  body: string;
  edges: string;
  cameras: string;
  battery: string;
  batteryPct?: number;
  functions: string;
  accessories: string;
  replacedParts: string;
  liquidDamage: string;
  imeiStatus: "clean" | "unknown" | "blocked";
  locks: { icloud: boolean; google: boolean; mdm: boolean };
}

export interface GradingResult {
  grade: Grade;
  technicalScore: string; // T1–T4
  cosmeticScore: string; // C1–C4
  reasons: string[];
  areaGrades: Partial<Record<GradingArea, Grade>>;
}

const GRADE_RANK: Record<Grade, number> = { G1: 1, G2: 2, G3: 3, G4: 4, G5: 5 };
const RANK_GRADE: Grade[] = ["G1", "G2", "G3", "G4", "G5"];

const TECHNICAL_AREAS: GradingArea[] = [
  "battery", "cameras", "functional", "locks", "imei", "liquidDamage", "replacedParts",
];
const COSMETIC_AREAS: GradingArea[] = ["screen", "body", "edges", "accessories"];

const AREA_LABELS: Record<GradingArea, string> = {
  screen: "Tela",
  body: "Carcaça",
  edges: "Bordas",
  cameras: "Câmeras",
  battery: "Bateria",
  functional: "Funcionalidades",
  accessories: "Acessórios",
  locks: "Bloqueios",
  imei: "IMEI",
  replacedParts: "Peças trocadas",
  liquidDamage: "Dano por líquido",
};

/** Limiares da Spec para a área de bateria a partir da saúde medida (%). */
export function batteryOptionFromPct(pct: number): string {
  if (pct >= 90) return "excellent";
  if (pct >= 80) return "good";
  if (pct >= 70) return "fair";
  if (pct >= 50) return "degraded";
  return "swollen_or_dead";
}

function scoreLabel(prefix: "T" | "C", grades: Grade[]): string {
  const worst = Math.max(1, ...grades.map((g) => GRADE_RANK[g]));
  return `${prefix}${Math.min(4, worst)}`;
}

export function calculateGrading(conditions: DeviceConditions): GradingResult {
  const batteryValue =
    conditions.batteryPct !== undefined
      ? batteryOptionFromPct(conditions.batteryPct)
      : conditions.battery;
  const lockValue =
    conditions.locks.icloud || conditions.locks.google || conditions.locks.mdm
      ? "locked"
      : "unlocked";

  const values: Record<GradingArea, string> = {
    screen: conditions.screen,
    body: conditions.body,
    edges: conditions.edges,
    cameras: conditions.cameras,
    battery: batteryValue,
    functional: conditions.functions,
    accessories: conditions.accessories,
    replacedParts: conditions.replacedParts,
    liquidDamage: conditions.liquidDamage,
    imei: conditions.imeiStatus,
    locks: lockValue,
  };

  const areaGrades: Partial<Record<GradingArea, Grade>> = {};
  for (const area of Object.keys(values) as GradingArea[]) {
    const g = gradeForOption(area, values[area]);
    if (g) areaGrades[area] = g;
  }
  const allGrades = Object.values(areaGrades) as Grade[];
  const worstRank = Math.max(1, ...allGrades.map((g) => GRADE_RANK[g]));
  const grade = RANK_GRADE[worstRank - 1];

  const reasons: string[] = [];
  for (const area of Object.keys(areaGrades) as GradingArea[]) {
    const g = areaGrades[area]!;
    if (g !== grade) continue;
    const opt = GRADING_CRITERIA[area].options.find((o) => o.value === values[area]);
    const label =
      area === "battery" && conditions.batteryPct !== undefined
        ? `Bateria ${conditions.batteryPct}% (${opt?.label ?? g})`
        : `${AREA_LABELS[area]}: ${opt?.label ?? values[area]} (${g})`;
    reasons.push(label);
  }
  if (lockValue === "locked") {
    const kinds = [
      conditions.locks.icloud ? "iCloud" : null,
      conditions.locks.google ? "Google" : null,
      conditions.locks.mdm ? "MDM corporativo" : null,
    ].filter(Boolean);
    reasons.push(`Bloqueio ativo (${kinds.join(", ")}) impede uso normal`);
  }

  return {
    grade,
    technicalScore: scoreLabel("T", TECHNICAL_AREAS.map((a) => areaGrades[a] ?? "G1")),
    cosmeticScore: scoreLabel("C", COSMETIC_AREAS.map((a) => areaGrades[a] ?? "G1")),
    reasons,
    areaGrades,
  };
}

export interface BreakdownLine {
  label: string;
  amountCents: number; // negativo = dedução
}

export interface OpenValuation {
  grade: Grade;
  technicalScore: string;
  cosmeticScore: string;
  reasons: string[];
  anchorCents: number;
  anchorSource: string;
  factor: number;
  breakdown: BreakdownLine[];
  estimatedCents: number;
  minCents: number;
  maxCents: number;
  currency: "BRL";
}

/**
 * Conta aberta: âncora real (mediana limpa do ML ou base catalogada G1)
 * × fator do grade − deduções pontuais itemizadas. Cada centavo aparece
 * em `breakdown[]`; o total nunca fica abaixo do piso da configuração.
 */
export function calculateOpenValuation(input: {
  marketStats: MarketStats | null;
  catalogBaseG1Cents: number | null;
  grading: GradingResult;
  conditions: DeviceConditions;
  config: PricingConfig;
}): OpenValuation {
  const { marketStats, catalogBaseG1Cents, grading, conditions, config } = input;
  const factor = config.gradeFactors[grading.grade] ?? 1;

  let anchorCents: number;
  let anchorSource: string;
  if (marketStats && marketStats.sampleSize > 0) {
    anchorCents = marketStats.medianCents;
    anchorSource = `Mediana limpa de mercado (n=${marketStats.sampleSize} anúncios, IQR)`;
  } else if (catalogBaseG1Cents) {
    anchorCents = catalogBaseG1Cents;
    anchorSource = "Base G1 da tabela de preços vigente";
  } else {
    anchorCents = Math.round(config.floorBrl * 100);
    anchorSource = "Piso mínimo (sem base de mercado disponível)";
  }

  const gradeValueCents = Math.round(anchorCents * factor);
  const breakdown: BreakdownLine[] = [
    { label: anchorSource, amountCents: anchorCents },
    {
      label: `Fator do grade ${grading.grade} (×${factor.toLocaleString("pt-BR", { maximumFractionDigits: 2 })})`,
      amountCents: gradeValueCents - anchorCents,
    },
  ];
  let running = gradeValueCents;

  const deduct = (label: string, cents: number) => {
    if (cents <= 0) return;
    breakdown.push({ label, amountCents: -Math.round(cents) });
    running -= Math.round(cents);
  };

  const pct = conditions.batteryPct;
  if (pct !== undefined && pct < 80) {
    deduct(`Bateria abaixo de 80% (${pct}%)`, gradeValueCents * 0.1);
    if (pct < 70) deduct(`Bateria abaixo de 70% (${pct}%)`, gradeValueCents * 0.05);
  }
  const defects: [boolean, string, string][] = [
    [conditions.screen === "broken", "Tela quebrada (reparo estimado)", "screen_cracked"],
    [conditions.screen === "cracked", "Tela trincada (reparo estimado)", "screen_cracked"],
    [
      conditions.cameras === "major_fault" || conditions.cameras === "not_working",
      "Falha de câmera (reparo estimado)",
      "camera_fault",
    ],
    [
      conditions.functions === "multiple_faults" || conditions.functions === "not_working",
      "Falha funcional (reparo estimado)",
      "functional_fault",
    ],
    [conditions.liquidDamage === "confirmed", "Dano por líquido (reparo estimado)", "liquid_damage"],
    [conditions.replacedParts === "third_party_parts", "Peça de terceiro (ajuste)", "replaced_parts"],
    [conditions.battery === "degraded" || conditions.battery === "swollen_or_dead", "Bateria degradada (troca estimada)", "battery_degraded"],
  ];
  for (const [active, label, key] of defects) {
    if (active) deduct(label, (config.repairCostByDefect[key] ?? 0) * 100);
  }

  deduct("Logística e manuseio", config.costs.logistics * 100);
  deduct("Garantia estendida (taxa)", running * config.costs.warrantyRate);
  deduct("Impostos (taxa)", running * config.costs.taxRate);
  deduct("Margem operacional (taxa)", running * config.costs.marginRate);

  const floorCents = Math.round(config.floorBrl * 100);
  const estimatedCents = Math.max(floorCents, running);
  if (estimatedCents !== running) {
    breakdown.push({ label: "Piso mínimo da tabela", amountCents: estimatedCents - running });
  }

  return {
    grade: grading.grade,
    technicalScore: grading.technicalScore,
    cosmeticScore: grading.cosmeticScore,
    reasons: grading.reasons,
    anchorCents,
    anchorSource,
    factor,
    breakdown,
    estimatedCents,
    minCents: Math.round(estimatedCents * (1 - config.bandWidth)),
    maxCents: Math.round(estimatedCents * (1 + config.bandWidth)),
    currency: "BRL",
  };
}

/** Luhn + TAC para feedback de IMEI na UI (espelho de validateImeiLuhn). */
export function analyzeImei(raw: string): {
  digits: string;
  validLength: boolean;
  luhnValid: boolean;
  tac: string | null;
} {
  const digits = raw.replace(/\D/g, "");
  let sum = 0;
  let alt = false;
  for (let i = digits.length - 1; i >= 0; i--) {
    let d = Number(digits[i]);
    if (alt) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
    alt = !alt;
  }
  return {
    digits,
    validLength: digits.length === 15,
    luhnValid: digits.length === 15 && sum % 10 === 0,
    tac: digits.length >= 8 ? digits.slice(0, 8) : null,
  };
}

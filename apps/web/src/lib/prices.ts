// Leitura das tabelas de preço e da configuração de precificação.
// Preço é configuração, nunca código: tudo vem de data/*.sample.json
// (versionados). PRICE_DATA_VERIFIED=true só depois de substituir a base
// por dados reais verificados.
import fs from "fs";
import path from "path";
import {
  deriveVerified,
  getActivePriceVersion,
  loadActivePrices,
  loadPriceTableRegistry,
} from "./price-versions";

export type Grade = "G1" | "G2" | "G3" | "G4" | "G5";

export interface PriceModel {
  brand: string;
  model: string;
  storage_gb: number;
  resale_expected_brl: Record<Grade, number>;
}

export interface PricesData {
  version: string;
  source: string;
  verified: boolean;
  currency: string;
  models: PriceModel[];
}

export interface PricingConfig {
  version: string;
  bandWidth: number;
  depreciationPerYear: number;
  floorBrl: number;
  gradeFactors: Record<Grade, number>;
  costs: {
    logistics: number;
    marginRate: number;
    taxRate: number;
    warrantyRate: number;
  };
  repairCostByDefect: Record<string, number>;
  platformCommissionRate: number;
  retentionDays: number;
}

const DATA_DIR = path.resolve(process.cwd(), "../../data");

// Fallback idêntico ao conteúdo de exemplo, usado apenas se os arquivos
// ainda não existirem no ambiente (ex.: build antes do data/ existir).
// Fonte continua marcada como "sample".
const FALLBACK_PRICES: PricesData = {
  version: "0.1.0",
  source: "sample",
  verified: false,
  currency: "BRL",
  models: [
    {
      brand: "Apple",
      model: "iPhone 13",
      storage_gb: 128,
      resale_expected_brl: { G1: 2600, G2: 2290, G3: 1920, G4: 1510, G5: 990 },
    },
    {
      brand: "Apple",
      model: "iPhone 12",
      storage_gb: 64,
      resale_expected_brl: { G1: 1900, G2: 1670, G3: 1410, G4: 1100, G5: 720 },
    },
    {
      brand: "Apple",
      model: "iPhone 11",
      storage_gb: 64,
      resale_expected_brl: { G1: 1400, G2: 1230, G3: 1040, G4: 810, G5: 530 },
    },
    {
      brand: "Samsung",
      model: "Galaxy S22",
      storage_gb: 128,
      resale_expected_brl: { G1: 1800, G2: 1580, G3: 1330, G4: 1040, G5: 680 },
    },
    {
      brand: "Samsung",
      model: "Galaxy S21",
      storage_gb: 128,
      resale_expected_brl: { G1: 1300, G2: 1140, G3: 960, G4: 750, G5: 490 },
    },
    {
      brand: "Samsung",
      model: "Galaxy A54",
      storage_gb: 128,
      resale_expected_brl: { G1: 950, G2: 840, G3: 700, G4: 550, G5: 360 },
    },
    {
      brand: "Motorola",
      model: "Moto G84",
      storage_gb: 256,
      resale_expected_brl: { G1: 850, G2: 750, G3: 630, G4: 490, G5: 320 },
    },
    {
      brand: "Xiaomi",
      model: "Redmi Note 13",
      storage_gb: 128,
      resale_expected_brl: { G1: 800, G2: 700, G3: 590, G4: 460, G5: 300 },
    },
  ],
};

const FALLBACK_CONFIG: PricingConfig = {
  version: "0.1.0",
  bandWidth: 0.08,
  depreciationPerYear: 0.12,
  floorBrl: 50,
  gradeFactors: { G1: 1.0, G2: 0.88, G3: 0.74, G4: 0.58, G5: 0.38 },
  costs: { logistics: 35, marginRate: 0.12, taxRate: 0.06, warrantyRate: 0.03 },
  repairCostByDefect: {
    battery_degraded: 120,
    camera_fault: 150,
    functional_fault: 100,
    liquid_damage: 250,
    replaced_parts: 90,
    screen_cracked: 180,
  },
  platformCommissionRate: 0.05,
  retentionDays: 365,
};

function readJson<T>(file: string, fallback: T): T {
  try {
    const raw = fs.readFileSync(path.join(DATA_DIR, file), "utf-8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function loadPrices(): PricesData {
  // Fase 3.2: a tabela em uso é a VERSÃO ATIVA do registro
  // (data/price-table-versions.json), com a flag `verified` DERIVADA
  // (PUBLISHED + revisor humano). Sem versão legível, cai para a amostra.
  try {
    const { data } = loadActivePrices();
    if (data && data.models.length > 0) return data;
  } catch {
    /* fallback abaixo */
  }
  return readJson<PricesData>("prices.sample.json", FALLBACK_PRICES);
}

export function loadPricingConfig(): PricingConfig {
  return readJson<PricingConfig>("pricing-config.sample.json", FALLBACK_CONFIG);
}

/**
 * Flag DERIVADA (Fase 3.2): true somente quando a versão de tabela ativa
 * está PUBLISHED e revisada por humano (ver deriveVerified). A variável
 * PRICE_DATA_VERIFIED=false continua como kill-switch; =true sozinha
 * nunca verifica nada.
 */
export function isPricesVerified(): boolean {
  const meta = getActivePriceVersion(loadPriceTableRegistry());
  return deriveVerified(meta);
}

export function listBrands(prices: PricesData): string[] {
  return [...new Set(prices.models.map((m) => m.brand))].sort();
}

export function listModels(prices: PricesData, brand: string): PriceModel[] {
  return prices.models.filter((m) => m.brand === brand);
}

export function findModel(
  prices: PricesData,
  brand: string,
  model: string,
  storageGb?: number,
): PriceModel | undefined {
  const candidates = prices.models.filter((m) => m.brand === brand && m.model === model);
  if (storageGb !== undefined) {
    return candidates.find((m) => m.storage_gb === storageGb) ?? candidates[0];
  }
  return candidates[0];
}

export function retentionDays(): number {
  const fromEnv = Number(process.env.RETENTION_DAYS);
  if (Number.isFinite(fromEnv) && fromEnv > 0) return fromEnv;
  return loadPricingConfig().retentionDays || 365;
}

// Feature flags simples por variável de ambiente (Fase 3).
// Default: módulos do piloto LIGADOS em staging/dev, desligáveis por env.
// Modo de manutenção (MAINTENANCE_MODE=true) é tratado no middleware.
export const FEATURES = {
  pilotRounds: "FEATURE_PILOT_ROUNDS",
  priceVersions: "FEATURE_PRICE_VERSIONS",
  syntheticDemo: "FEATURE_SYNTHETIC_DEMO",
} as const;

export type FeatureName = keyof typeof FEATURES;

const DEFAULTS: Record<FeatureName, boolean> = {
  pilotRounds: true,
  priceVersions: true,
  syntheticDemo: true,
};

export function isFeatureEnabled(name: FeatureName): boolean {
  const raw = process.env[FEATURES[name]];
  if (raw === undefined || raw === "") return DEFAULTS[name];
  return raw === "true" || raw === "1";
}

export function isMaintenanceMode(): boolean {
  return process.env.MAINTENANCE_MODE === "true";
}

export function appEnv(): string {
  return process.env.APP_ENV ?? process.env.NODE_ENV ?? "development";
}

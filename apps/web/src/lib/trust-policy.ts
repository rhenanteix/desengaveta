// Leitura da política de confiança (data/trust-policy.json).
// Mesmo padrão de prices.ts: o arquivo versionado é a fonte; o fallback em
// código só existe para o ambiente sem o arquivo. Garantia, validade da
// consulta, links oficiais e rótulos de grade vêm daqui — nunca hardcoded
// espalhado pela UI.
import fs from "fs";
import path from "path";
import { DEFAULT_TRUST_POLICY, type TrustPolicy } from "./provenance";

const DATA_DIR = path.resolve(process.cwd(), "../../data");

let cached: TrustPolicy | null = null;

export function loadTrustPolicy(): TrustPolicy {
  if (cached) return cached;
  try {
    const raw = fs.readFileSync(path.join(DATA_DIR, "trust-policy.json"), "utf-8");
    const parsed = JSON.parse(raw) as Partial<TrustPolicy>;
    cached = {
      ...DEFAULT_TRUST_POLICY,
      ...parsed,
      officialLinks: { ...DEFAULT_TRUST_POLICY.officialLinks, ...(parsed.officialLinks ?? {}) },
      gradeLabels: { ...DEFAULT_TRUST_POLICY.gradeLabels, ...(parsed.gradeLabels ?? {}) },
    };
  } catch {
    cached = DEFAULT_TRUST_POLICY;
  }
  return cached;
}

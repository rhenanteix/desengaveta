// Garantia do selo "no papel": termos versionados (data/warranty-terms.json),
// hash do texto vigente e cálculo de prazos (7 dias de arrependimento +
// 12 meses de garantia técnica, da política de confiança).
//
// A Desengaveta é intermediário neutro: quem garante é a empresa vendedora
// parceira, que ACEITA a versão vigente dos termos por aparelho (registro
// imutável no store). O texto é MODELO e requer revisão jurídica — o
// disclaimer vai junto em toda superfície (API, PDF, página pública).
import { createHash } from "crypto";
import fs from "fs";
import path from "path";
import { canonicalJson, type TrustPolicy } from "./provenance";
import { loadTrustPolicy } from "./trust-policy";

export interface WarrantyClause {
  id: string;
  title: string;
  text: string;
}

export interface WarrantyTerms {
  version: string;
  effectiveFrom: string;
  status: string;
  title: string;
  disclaimer: string;
  parties: string;
  clauses: WarrantyClause[];
}

/** data/ fica na raiz do repo; o cwd varia (apps/web no Next, raiz nos testes). */
function dataFile(name: string): string {
  const candidates = [
    path.resolve(process.cwd(), "../../data", name),
    path.resolve(process.cwd(), "data", name),
    path.resolve(process.cwd(), "apps/web/../../data", name),
  ];
  return candidates.find((c) => fs.existsSync(c)) ?? candidates[0];
}

/** Fallback mínimo se o arquivo não existir no ambiente (a fonte é o JSON). */
export const DEFAULT_WARRANTY_TERMS: WarrantyTerms = {
  version: "1.0.0-modelo",
  effectiveFrom: "2027-01-01",
  status: "modelo-requer-revisao-juridica",
  title: "Termo de garantia do selo Desengaveta — modelo",
  disclaimer:
    "MODELO — requer revisão jurídica por advogado antes de uso comercial. Este texto não é parecer jurídico.",
  parties:
    "A Desengaveta é intermediário neutro; quem vende e responde pela garantia é a empresa vendedora parceira.",
  clauses: [
    {
      id: "garantia-tecnica",
      title: "1. Garantia técnica de 12 meses",
      text: "A vendedora parceira garante o funcionamento do aparelho por 12 meses da venda registrada.",
    },
    {
      id: "arrependimento",
      title: "2. Arrependimento em 7 dias",
      text: "Devolução sem burocracia nos primeiros 7 dias corridos da entrega, com restituição do valor pago.",
    },
  ],
};

let cached: WarrantyTerms | null = null;

export function loadWarrantyTerms(): WarrantyTerms {
  if (cached) return cached;
  try {
    const raw = fs.readFileSync(dataFile("warranty-terms.json"), "utf-8");
    const parsed = JSON.parse(raw) as WarrantyTerms;
    if (!parsed.version || !Array.isArray(parsed.clauses) || parsed.clauses.length === 0) {
      throw new Error("warranty-terms.json inválido");
    }
    cached = parsed;
  } catch {
    cached = DEFAULT_WARRANTY_TERMS;
  }
  return cached;
}

/** SHA-256 canônico do texto vigente — o aceite registra este hash. */
export function warrantyTermsHash(terms: WarrantyTerms = loadWarrantyTerms()): string {
  return createHash("sha256").update(canonicalJson(terms)).digest("hex");
}

export interface WarrantyDeadlines {
  soldAt: string;
  /** Fim do arrependimento (entrega/venda + regretDays, fim do dia UTC). */
  regretEndsAt: string;
  /** Fim da garantia técnica (venda + warrantyMonths). */
  warrantyEndsAt: string;
  regretDays: number;
  warrantyMonths: number;
}

/** Soma meses preservando o dia (31/jan + 1 mês = 28/29 fev). */
export function addMonths(date: Date, months: number): Date {
  const d = new Date(date.getTime());
  const day = d.getUTCDate();
  d.setUTCDate(1);
  d.setUTCMonth(d.getUTCMonth() + months);
  const lastDay = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 0)).getUTCDate();
  d.setUTCDate(Math.min(day, lastDay));
  return d;
}

export function warrantyDeadlines(
  soldAtIso: string,
  policy: TrustPolicy = loadTrustPolicy(),
): WarrantyDeadlines {
  const soldAt = new Date(soldAtIso);
  if (Number.isNaN(soldAt.getTime())) throw new Error("Data da venda inválida.");
  const regret = new Date(soldAt.getTime() + policy.regretDays * 24 * 60 * 60 * 1000);
  const warranty = addMonths(soldAt, policy.warrantyMonths);
  return {
    soldAt: soldAt.toISOString(),
    regretEndsAt: regret.toISOString(),
    warrantyEndsAt: warranty.toISOString(),
    regretDays: policy.regretDays,
    warrantyMonths: policy.warrantyMonths,
  };
}

export type ClaimKind = "arrependimento" | "garantia-tecnica";
export type ClaimStatus = "aberto" | "em-atendimento" | "resolvido" | "negado" | "cancelado";

/** O acionamento está dentro do prazo do tipo pedido? */
export function claimWithinDeadline(
  kind: ClaimKind,
  openedAtIso: string,
  deadlines: WarrantyDeadlines,
): boolean {
  const opened = new Date(openedAtIso).getTime();
  if (Number.isNaN(opened)) return false;
  const limit = new Date(
    kind === "arrependimento" ? deadlines.regretEndsAt : deadlines.warrantyEndsAt,
  ).getTime();
  return opened <= limit;
}

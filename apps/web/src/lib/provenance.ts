// Domínio puro da frente "confiança radical / procedência verificável".
//
// Regra de honestidade que atravessa todo o módulo: NÃO existe API pública
// de consulta de IMEI no Brasil. O Celular Legal (Anatel) tem captcha e o
// Celular Seguro/BNCR (MJSP) exige login gov.br. Portanto o sistema nunca
// "consulta" sozinho nem inventa resultado: ele REGISTRA a consulta feita
// manualmente pelo parceiro/admin nos canais oficiais (fonte, status,
// data/hora, quem consultou, evidência opcional) e dá ao cliente os links
// + tutorial para conferir ele mesmo. O status padrão é "não consultado".
// "Sem restrição na data da consulta" NÃO é garantia absoluta de
// procedência — os textos públicos dizem isso com todas as letras.
//
// A Desengaveta é intermediário neutro: não vende nem tem estoque. O selo/
// passaporte é emitido pela avaliação Desengaveta; a garantia (meses +
// arrependimento) é EXIGÊNCIA do selo para a empresa vendedora parceira.
// Os valores vêm da política em data/trust-policy.json ("preço é
// configuração, nunca código" — garantia também).
import { createHash } from "crypto";
import type { Grade } from "./prices";

// ---------------------------------------------------------------------------
// Política de confiança (configuração)
// ---------------------------------------------------------------------------
export interface TrustPolicy {
  version: string;
  /** Dias que uma consulta oficial "sem restrição" vale para o selo. */
  checkValidityDays: number;
  /** Garantia técnica mínima exigida da vendedora parceira (meses). */
  warrantyMonths: number;
  /** Arrependimento sem burocracia exigido da vendedora parceira (dias). */
  regretDays: number;
  /** Fotos reais mínimas do aparelho específico para o selo. */
  minPhotos: number;
  requireImeiPhoto: boolean;
  officialLinks: { anatel: string; celularSeguro: string };
  gradeLabels: Record<Grade, string>;
}

/** Fallback idêntico a data/trust-policy.json (padrão de prices.ts): usado
 *  só se o arquivo não existir no ambiente. A fonte é o arquivo. */
export const DEFAULT_TRUST_POLICY: TrustPolicy = {
  version: "0.1.0",
  checkValidityDays: 30,
  warrantyMonths: 12,
  regretDays: 7,
  minPhotos: 4,
  requireImeiPhoto: true,
  officialLinks: {
    anatel: "https://www.gov.br/anatel/pt-br/assuntos/celular-legal/consulte-sua-situacao",
    celularSeguro: "https://celularseguro.mj.gov.br",
  },
  gradeLabels: {
    G1: "Como Novo",
    G2: "Excelente",
    G3: "Bom — marcas leves de uso",
    G4: "Regular — marcas visíveis ou função limitada",
    G5: "Para peças / com defeito",
  },
};

/** Código fixo do passaporte de EXEMPLO do seed sintético (demonstração). */
export const DEMO_PASSPORT_CODE = "EXEMPLO-DEMO";

export function gradeLabel(grade: Grade, policy: TrustPolicy = DEFAULT_TRUST_POLICY): string {
  return `${grade} — ${policy.gradeLabels[grade] ?? grade}`;
}

/** Texto da garantia do selo, montado da configuração (nunca hardcoded). */
export function warrantyText(policy: TrustPolicy = DEFAULT_TRUST_POLICY): string {
  return `${policy.warrantyMonths} meses de garantia técnica + ${policy.regretDays} dias de arrependimento sem burocracia, exigidos pelo selo da empresa vendedora parceira (a Desengaveta avalia e emite o passaporte; quem vende é a parceira).`;
}

// ---------------------------------------------------------------------------
// IMEI: normalização, Luhn e máscara
// ---------------------------------------------------------------------------
/** Remove tudo que não é dígito (espaços, hífens, o *#06# colado junto). */
export function normalizeImei(raw: string): string {
  return (raw ?? "").replace(/\D/g, "");
}

export function isValidImei(raw: string): boolean {
  const imei = normalizeImei(raw);
  if (!/^\d{15}$/.test(imei)) return false;
  let sum = 0;
  for (let i = 0; i < 15; i++) {
    let d = Number(imei[i]);
    // Luhn: dobra os dígitos em posição par a partir da direita
    // (o dígito verificador é a posição 1).
    if ((15 - i) % 2 === 0) {
      d *= 2;
      if (d > 9) d -= 9;
    }
    sum += d;
  }
  return sum % 10 === 0;
}

/** Máscara para listagens/laudo: primeiros 6 e últimos 2 dígitos. */
export function maskImeiDigits(raw: string): string {
  const digits = normalizeImei(raw);
  if (digits.length < 8) return "••••";
  return `${digits.slice(0, 6)}••••••${digits.slice(-2)}`;
}

export interface ImeiValidation {
  valid: boolean;
  normalized: string;
  masked: string;
  message: string;
}

/** Validação pública de IMEI: só formato/Luhn. Não consulta base oficial
 *  nenhuma e não persiste o número digitado. */
export function validateImeiInput(raw: string): ImeiValidation {
  const normalized = normalizeImei(raw ?? "");
  const masked = maskImeiDigits(normalized);
  if (normalized.length !== 15) {
    return {
      valid: false,
      normalized,
      masked,
      message: `O IMEI tem 15 dígitos — você digitou ${normalized.length}. Disque *#06# no aparelho para ver o número na tela.`,
    };
  }
  if (!isValidImei(normalized)) {
    return {
      valid: false,
      normalized,
      masked,
      message:
        "Este número não passa na verificação do dígito final (Luhn) — provavelmente há um dígito trocado. Confira discando *#06#.",
    };
  }
  return {
    valid: true,
    normalized,
    masked,
    message:
      "Formato válido (15 dígitos e dígito verificador correto). Isso NÃO diz se há restrição: consulte agora nos canais oficiais abaixo — é gratuito.",
  };
}

// ---------------------------------------------------------------------------
// Consultas oficiais registradas manualmente
// ---------------------------------------------------------------------------
export type OfficialCheckSource = "anatel" | "celular-seguro";
/** "nao-consultado" é o estado derivado quando não há registro — nunca é
 *  um resultado que alguém registra. */
export type OfficialCheckStatus =
  | "sem-restricao"
  | "com-restricao"
  | "inconclusivo"
  | "nao-consultado";
export type RecordableCheckStatus = Exclude<OfficialCheckStatus, "nao-consultado">;

export const CHECK_SOURCE_LABEL: Record<OfficialCheckSource, string> = {
  anatel: "Anatel — Celular Legal",
  "celular-seguro": "Celular Seguro / BNCR (MJSP)",
};

export const CHECK_STATUS_LABEL: Record<OfficialCheckStatus, string> = {
  "sem-restricao": "Sem restrição na data da consulta",
  "com-restricao": "Com restrição",
  inconclusivo: "Inconclusivo",
  "nao-consultado": "Não consultado",
};

export interface ProvenanceCheck {
  id: string;
  /** IMEI consultado (normalizado, 15 dígitos). Dual SIM = um registro por IMEI. */
  imei: string;
  source: OfficialCheckSource;
  status: RecordableCheckStatus;
  /** Quando a consulta foi feita no canal oficial (ISO). */
  checkedAt: string;
  /** Quem consultou (identificador interno; não vai para a página pública). */
  checkedBy: string;
  /** Rótulo público de quem consultou (organização parceira/plataforma). */
  checkedByLabel: string;
  /** Print/evidência opcional (URL já sem dados pessoais). */
  evidenceUrl?: string;
  /** Foto de evidência enviada pela API (upload com EXIF removido). */
  evidencePhotoId?: string;
  /** Origem do registro: manual assistido ou provedor externo contratado.
   *  Nunca "consulta automática oficial" — isso não existe. */
  origin?: "manual" | "provider";
  /** Id da consulta no provedor externo (quando origin = "provider"). */
  providerExternalId?: string;
  note?: string;
  /** true só no seed de demonstração — nunca conta como consulta real. */
  synthetic?: boolean;
}

export interface RepairRecord {
  id: string;
  description: string;
  performedAt: string;
  performedByLabel?: string;
  /** Peça original do fabricante? (quando se aplica) */
  originalPart?: boolean;
}

export interface DevicePassport {
  code: string;
  /** SHA-256 do snapshot canônico de emissão (ver passportHash). */
  hash: string;
  issuedAt: string;
  issuedBy: string;
  revokedAt?: string;
  revokeReason?: string;
  /** true só no exemplo sintético do seed. */
  synthetic?: boolean;
  /** Snapshot público congelado na emissão — é sobre ele que o hash é
   *  calculado, então qualquer adulteração posterior quebra a conferência. */
  snapshot?: Record<string, unknown>;
}

/** Consulta mais recente de um IMEI numa fonte (ou null = não consultado). */
export function latestCheck(
  checks: ProvenanceCheck[],
  imei: string,
  source: OfficialCheckSource,
  opts: { allowSynthetic?: boolean } = {},
): ProvenanceCheck | null {
  const target = normalizeImei(imei);
  const candidates = checks.filter(
    (c) =>
      normalizeImei(c.imei) === target &&
      c.source === source &&
      (opts.allowSynthetic || !c.synthetic),
  );
  if (candidates.length === 0) return null;
  return candidates.sort((a, b) => b.checkedAt.localeCompare(a.checkedAt))[0];
}

export function isCheckExpired(
  check: ProvenanceCheck,
  policy: TrustPolicy = DEFAULT_TRUST_POLICY,
  now: Date = new Date(),
): boolean {
  const ageMs = now.getTime() - new Date(check.checkedAt).getTime();
  return ageMs > policy.checkValidityDays * 24 * 60 * 60 * 1000;
}

// ---------------------------------------------------------------------------
// Checklist do selo
// ---------------------------------------------------------------------------
export interface SealInspectionInput {
  finalized: boolean;
  batteryHealthPct?: number;
  photos: string[];
  imeiPhotoUrl?: string;
  locks: { icloud: boolean; google: boolean; mdm: boolean };
  wiped: boolean;
}

export interface SealChecklistInput {
  /** IMEI principal + IMEI 2 quando dual SIM. */
  imeis: string[];
  checks: ProvenanceCheck[];
  inspection: SealInspectionInput | null;
  invoiceNumber?: string;
  invoiceAbsentDeclared?: boolean;
  /** Aceite vigente dos termos de garantia pela vendedora parceira.
   *  Sem aceite não há selo (decisão API v1): a garantia é obrigação
   *  dela e precisa estar registrada antes da emissão. */
  warrantyAccepted?: boolean;
  warrantyTermsVersion?: string;
}

export interface SealChecklistItem {
  key: string;
  label: string;
  ok: boolean;
  detail: string;
}

export interface SealChecklist {
  complete: boolean;
  items: SealChecklistItem[];
  /** Itens faltantes em linguagem legível (para UI e erro de emissão). */
  missing: string[];
}

export function evaluateSealChecklist(
  input: SealChecklistInput,
  policy: TrustPolicy = DEFAULT_TRUST_POLICY,
  now: Date = new Date(),
  opts: { allowSyntheticChecks?: boolean } = {},
): SealChecklist {
  const items: SealChecklistItem[] = [];
  const imeis = input.imeis.map(normalizeImei).filter(Boolean);

  const imeisOk = imeis.length > 0 && imeis.every((i) => isValidImei(i));
  items.push({
    key: "imei-valido",
    label: "IMEI válido (15 dígitos, dígito verificador)",
    ok: imeisOk,
    detail: imeisOk
      ? imeis.map(maskImeiDigits).join(" · ")
      : "IMEI ausente ou inválido — confira discando *#06#.",
  });

  // As duas consultas oficiais, para CADA IMEI (dual SIM = os dois).
  for (const imei of imeis) {
    for (const source of ["anatel", "celular-seguro"] as OfficialCheckSource[]) {
      const label = `Consulta ${CHECK_SOURCE_LABEL[source]} — IMEI ${maskImeiDigits(imei)}`;
      const check = latestCheck(input.checks, imei, source, {
        allowSynthetic: opts.allowSyntheticChecks,
      });
      let ok = false;
      let detail: string;
      if (!check) {
        detail = "Não consultado. A consulta é manual no canal oficial; registre o resultado aqui.";
      } else if (check.status === "com-restricao") {
        detail = `Com restrição em ${formatDateTime(check.checkedAt)} — aparelho fora do selo.`;
      } else if (check.status === "inconclusivo") {
        detail = `Inconclusivo em ${formatDateTime(check.checkedAt)} — refaça a consulta no canal oficial.`;
      } else if (isCheckExpired(check, policy, now)) {
        detail = `Sem restrição em ${formatDateTime(check.checkedAt)}, mas venceu a validade de ${policy.checkValidityDays} dias — reconsulte.`;
      } else {
        ok = true;
        detail = `Sem restrição em ${formatDateTime(check.checkedAt)} (válida por ${policy.checkValidityDays} dias).`;
      }
      items.push({ key: `consulta-${source}-${imei.slice(-2)}`, label, ok, detail });
    }
  }

  const insp = input.inspection;
  items.push({
    key: "laudo-finalizado",
    label: "Laudo técnico finalizado",
    ok: Boolean(insp?.finalized),
    detail: insp?.finalized ? "Laudo finalizado e imutável." : "Finalize o laudo da vistoria.",
  });
  items.push({
    key: "bateria-medida",
    label: "Saúde da bateria medida (%)",
    ok: insp?.batteryHealthPct !== undefined,
    detail:
      insp?.batteryHealthPct !== undefined
        ? `${insp.batteryHealthPct}% medido na vistoria.`
        : "Meça e registre a saúde da bateria (e os ciclos, quando houver).",
  });
  const photoCount = insp?.photos.filter(Boolean).length ?? 0;
  items.push({
    key: "fotos-reais",
    label: `Fotos reais do aparelho (mín. ${policy.minPhotos})`,
    ok: photoCount >= policy.minPhotos,
    detail:
      photoCount >= policy.minPhotos
        ? `${photoCount} fotos do aparelho específico (frente, verso, bordas, tela ligada).`
        : `${photoCount} de ${policy.minPhotos} fotos — foto de catálogo não vale; mostre riscos e marcas.`,
  });
  if (policy.requireImeiPhoto) {
    items.push({
      key: "foto-imei",
      label: "Foto do IMEI na tela (*#06#)",
      ok: Boolean(insp?.imeiPhotoUrl),
      detail: insp?.imeiPhotoUrl
        ? "Foto do IMEI na tela registrada."
        : "Fotografe a tela com o IMEI (*#06#) ao lado do aparelho.",
    });
  }
  const locked = insp ? insp.locks.icloud || insp.locks.google || insp.locks.mdm : true;
  items.push({
    key: "sem-bloqueios",
    label: "Sem bloqueios (iCloud / Google / MDM)",
    ok: Boolean(insp) && !locked,
    detail: !insp
      ? "Depende do laudo."
      : locked
        ? "Há bloqueio ativo — libere antes do selo."
        : "Nenhum bloqueio constatado na vistoria.",
  });
  items.push({
    key: "sanitizado",
    label: "Dados sanitizados",
    ok: Boolean(insp?.wiped),
    detail: insp?.wiped
      ? "Apagamento confirmado no laudo."
      : "Confirme a sanitização dos dados no laudo.",
  });
  const invoiceOk = Boolean(input.invoiceNumber?.trim()) || Boolean(input.invoiceAbsentDeclared);
  items.push({
    key: "nota-fiscal",
    label: "Nota fiscal de entrada (ou ausência declarada)",
    ok: invoiceOk,
    detail: input.invoiceNumber?.trim()
      ? `Nota fiscal de entrada nº ${input.invoiceNumber.trim()} registrada.`
      : input.invoiceAbsentDeclared
        ? "Ausência de nota fiscal declarada por quem entregou o aparelho."
        : "Registre o número da nota fiscal de entrada ou declare a ausência.",
  });

  items.push({
    key: "garantia-aceita",
    label: `Garantia do selo aceita pela vendedora parceira (${policy.warrantyMonths} meses + ${policy.regretDays} dias)`,
    ok: Boolean(input.warrantyAccepted),
    detail: input.warrantyAccepted
      ? `Termos de garantia aceitos${input.warrantyTermsVersion ? ` (versão ${input.warrantyTermsVersion})` : ""} e registrados.`
      : "A vendedora parceira precisa aceitar os termos de garantia vigentes antes da emissão do passaporte.",
  });

  const missing = items.filter((i) => !i.ok).map((i) => `${i.label}: ${i.detail}`);
  return { complete: missing.length === 0, items, missing };
}

// ---------------------------------------------------------------------------
// Hash canônico do passaporte
// ---------------------------------------------------------------------------
/** JSON canônico: chaves ordenadas recursivamente, sem espaços. */
export function canonicalJson(value: unknown): string {
  if (value === null || typeof value !== "object") return JSON.stringify(value) ?? "null";
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  const entries = Object.entries(value as Record<string, unknown>)
    .filter(([, v]) => v !== undefined)
    .sort(([a], [b]) => a.localeCompare(b));
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalJson(v)}`).join(",")}}`;
}

export function passportHash(snapshot: Record<string, unknown>): string {
  return createHash("sha256").update(canonicalJson(snapshot)).digest("hex");
}

export function formatDateTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo" });
}

// Camada de provedores de consulta de IMEI.
//
// VERDADE CENTRAL: não existe API oficial pública da Anatel (Celular
// Legal, com captcha) nem do Celular Seguro/BNCR (login gov.br). Raspar,
// contornar captcha ou automatizar login gov.br é PROIBIDO aqui. Os dois
// caminhos legítimos, e só eles:
//  1. Provedor manual assistido (funciona hoje): a parceira consulta no
//     canal oficial e registra fonte/status/data/evidência na API.
//  2. Provedor externo autorizado/contratado: adaptador HTTP genérico
//     (env IMEI_PROVIDER_URL + IMEI_PROVIDER_API_KEY) para um serviço que
//     a Desengaveta venha a contratar com acesso legítimo às bases.
//     Sem configuração, a API responde 501 provider_not_configured com as
//     instruções manuais — nunca finge que consultou.
//
// Contrato esperado do provedor externo (documentado em docs/api-v1.md):
//   POST {IMEI_PROVIDER_URL}
//   Authorization: Bearer {IMEI_PROVIDER_API_KEY}
//   { "imei": "15 dígitos", "source": "anatel" | "celular-seguro" }
//   → 200 { "status": "sem-restricao" | "com-restricao" | "inconclusivo",
//           "checkedAt": "ISO-8601", "externalId": "id do provedor",
//           "note": "opcional" }
import { z } from "zod";
import type { OfficialCheckSource, RecordableCheckStatus } from "./provenance";
import { loadTrustPolicy } from "./trust-policy";

export class ImeiProviderError extends Error {
  code: string;
  httpStatus: number;
  details?: unknown;
  constructor(code: string, message: string, httpStatus: number, details?: unknown) {
    super(message);
    this.name = "ImeiProviderError";
    this.code = code;
    this.httpStatus = httpStatus;
    this.details = details;
  }
}

export interface ImeiProviderConfig {
  url: string;
  apiKey: string;
  timeoutMs: number;
}

export function imeiProviderConfigFromEnv(
  env: NodeJS.ProcessEnv = process.env,
): ImeiProviderConfig | null {
  const url = env.IMEI_PROVIDER_URL?.trim();
  const apiKey = env.IMEI_PROVIDER_API_KEY?.trim();
  if (!url || !apiKey) return null;
  const timeoutMs = Number(env.IMEI_PROVIDER_TIMEOUT_MS ?? 10_000);
  return {
    url,
    apiKey,
    timeoutMs: Number.isFinite(timeoutMs) && timeoutMs > 0 ? timeoutMs : 10_000,
  };
}

/** Instruções do caminho manual, devolvidas quando não há provedor. */
export function manualCheckInstructions(): {
  mode: "manual-assistido";
  steps: string[];
  officialLinks: { anatel: string; celularSeguro: string };
} {
  const policy = loadTrustPolicy();
  return {
    mode: "manual-assistido",
    steps: [
      "Disque *#06# no aparelho e anote o IMEI (dual SIM: os dois).",
      "Consulte na Anatel — Celular Legal (gratuito, sem cadastro) e no Celular Seguro/BNCR (login gov.br, opção \"Celulares com Restrição\").",
      "Registre o resultado em POST /api/v1/devices/{id}/provenance/checks com fonte, status, data/hora e, se quiser, a foto de evidência já enviada.",
      "Não existe API oficial pública: nenhum sistema pode consultar essas bases automaticamente sem contrato/autorização. Não contorne captcha nem automatize login gov.br.",
    ],
    officialLinks: policy.officialLinks,
  };
}

const providerResponseSchema = z.object({
  status: z.enum(["sem-restricao", "com-restricao", "inconclusivo"]),
  checkedAt: z.string().datetime({ offset: true }).optional(),
  externalId: z.string().min(1).max(200),
  note: z.string().max(500).optional(),
});

export interface ProviderCheckResult {
  status: RecordableCheckStatus;
  checkedAt: string;
  externalId: string;
  note?: string;
}

/**
 * Executa a consulta no provedor externo configurado. Sem configuração:
 * ImeiProviderError provider_not_configured (501) com instruções manuais.
 * Timeout/erro/resposta inválida do provedor: erro tratado, nada é
 * registrado como consulta.
 */
export async function runImeiProviderCheck(
  input: { imei: string; source: OfficialCheckSource },
  opts: { config?: ImeiProviderConfig | null; fetchFn?: typeof fetch } = {},
): Promise<ProviderCheckResult> {
  const config = opts.config !== undefined ? opts.config : imeiProviderConfigFromEnv();
  if (!config) {
    throw new ImeiProviderError(
      "provider_not_configured",
      "Nenhum provedor externo de consulta de IMEI está configurado (IMEI_PROVIDER_URL/IMEI_PROVIDER_API_KEY). Não existe API oficial pública da Anatel/Celular Seguro — use o registro manual assistido.",
      501,
      manualCheckInstructions(),
    );
  }
  const fetchFn = opts.fetchFn ?? fetch;
  let res: Response;
  try {
    res = await fetchFn(config.url, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${config.apiKey}`,
      },
      body: JSON.stringify({ imei: input.imei, source: input.source }),
      signal: AbortSignal.timeout(config.timeoutMs),
    });
  } catch (e) {
    const timedOut = e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError");
    throw new ImeiProviderError(
      timedOut ? "provider_timeout" : "provider_unreachable",
      timedOut
        ? `O provedor de consulta não respondeu em ${config.timeoutMs} ms. Nenhuma consulta foi registrada; tente de novo ou registre manualmente.`
        : "Não foi possível falar com o provedor de consulta. Nenhuma consulta foi registrada; tente de novo ou registre manualmente.",
      502,
    );
  }
  if (!res.ok) {
    throw new ImeiProviderError(
      "provider_error",
      `O provedor de consulta respondeu HTTP ${res.status}. Nenhuma consulta foi registrada.`,
      502,
      { providerStatus: res.status },
    );
  }
  let json: unknown;
  try {
    json = await res.json();
  } catch {
    throw new ImeiProviderError(
      "provider_invalid_response",
      "O provedor de consulta devolveu resposta não-JSON. Nenhuma consulta foi registrada.",
      502,
    );
  }
  const parsed = providerResponseSchema.safeParse(json);
  if (!parsed.success) {
    throw new ImeiProviderError(
      "provider_invalid_response",
      "A resposta do provedor de consulta não segue o contrato (status/checkedAt/externalId). Nenhuma consulta foi registrada.",
      502,
      parsed.error.flatten(),
    );
  }
  return {
    status: parsed.data.status,
    checkedAt: parsed.data.checkedAt ?? new Date().toISOString(),
    externalId: parsed.data.externalId,
    note: parsed.data.note,
  };
}

// Fundação da API v1 de parceiro: envelope de erro com código estável,
// X-Request-Id em toda resposta, auth Bearer por chave com escopos,
// rate limit por chave + por IP, validação zod com detalhe por campo,
// idempotência nos POSTs que criam registro e paginação.
//
// Contrato de erro: { "error": { "code": "...", "message": "...",
// "details": ... } } — code é estável para integração; message é pt-BR
// para humano. Sucesso devolve o recurso (sem envelope extra).
import { createHash, randomUUID } from "crypto";
import { NextResponse } from "next/server";
import type { ZodSchema } from "zod";
import { clientIp, rateLimit } from "./rate-limit";
import {
  apiKeyActorUser,
  authenticateApiKey,
  getDeviceById,
  getIdempotencyRecord,
  orgCanAccessDevice,
  saveIdempotencyRecord,
  type ApiKeyRecord,
  type ApiScope,
  type LotDevice,
  type SessionUser,
} from "./store";

export class ApiV1Error extends Error {
  code: string;
  status: number;
  details?: unknown;
  constructor(code: string, message: string, status: number, details?: unknown) {
    super(message);
    this.name = "ApiV1Error";
    this.code = code;
    this.status = status;
    this.details = details;
  }
}

export function requestIdOf(req: Request): string {
  return req.headers.get("x-request-id")?.slice(0, 100) || randomUUID();
}

export function v1Ok(req: Request, data: unknown, status = 200): NextResponse {
  const res = NextResponse.json(data, { status });
  res.headers.set("X-Request-Id", requestIdOf(req));
  return res;
}

export function v1Err(
  req: Request,
  code: string,
  message: string,
  status: number,
  details?: unknown,
): NextResponse {
  const res = NextResponse.json(
    { error: { code, message, ...(details !== undefined ? { details } : {}) } },
    { status },
  );
  res.headers.set("X-Request-Id", requestIdOf(req));
  return res;
}

export function v1ErrorResponse(req: Request, e: unknown): NextResponse {
  if (e instanceof ApiV1Error) return v1Err(req, e.code, e.message, e.status, e.details);
  const message = e instanceof Error ? e.message : "Erro interno.";
  // Erros de domínio do store são mensagens pt-BR acionáveis (422).
  return v1Err(req, "unprocessable", message, 422);
}

/** Rate limit por IP (todas as rotas v1) — 120/min por rota. */
export function v1RateLimitIp(req: Request, limit = 120): NextResponse | null {
  const path = new URL(req.url).pathname;
  const result = rateLimit(`v1:ip:${clientIp(req)}:${path}`, limit);
  if (!result.ok) {
    const res = v1Err(req, "rate_limited", "Muitas requisições. Tente novamente em instantes.", 429);
    res.headers.set("Retry-After", String(result.retryAfterSeconds));
    return res;
  }
  return null;
}

export interface ApiV1Auth {
  key: ApiKeyRecord;
  user: SessionUser;
}

/**
 * Auth Bearer + escopo + rate limit por chave (300/min). Sem chave válida:
 * 401 unauthorized. Sem o escopo da rota: 403 insufficient_scope.
 */
export function requireApiKey(
  req: Request,
  scope: ApiScope,
): ApiV1Auth | { response: NextResponse } {
  const limited = v1RateLimitIp(req);
  if (limited) return { response: limited };
  const header = req.headers.get("authorization") ?? "";
  const secret = header.startsWith("Bearer ") ? header.slice(7).trim() : "";
  const key = secret ? authenticateApiKey(secret) : null;
  if (!key) {
    return {
      response: v1Err(
        req,
        "unauthorized",
        "Chave de API ausente, inválida ou revogada. Envie Authorization: Bearer <chave>.",
        401,
      ),
    };
  }
  const keyLimit = rateLimit(`v1:key:${key.id}`, 300);
  if (!keyLimit.ok) {
    const res = v1Err(req, "rate_limited", "Limite da chave de API atingido. Tente em instantes.", 429);
    res.headers.set("Retry-After", String(keyLimit.retryAfterSeconds));
    return { response: res };
  }
  if (!key.scopes.includes(scope)) {
    return {
      response: v1Err(
        req,
        "insufficient_scope",
        `Esta chave não tem o escopo ${scope} (escopos atuais: ${key.scopes.join(", ")}).`,
        403,
      ),
    };
  }
  return { key, user: apiKeyActorUser(key) };
}

/**
 * Aparelho acessível pela organização da chave (multi-tenant). Aparelho de
 * outra org responde 404 — a API não confirma existência fora do tenant.
 */
export function deviceForApiKey(
  req: Request,
  auth: ApiV1Auth,
  deviceId: string,
): { device: LotDevice } | { response: NextResponse } {
  const device = getDeviceById(deviceId);
  if (!device || !orgCanAccessDevice(auth.key.orgId, device)) {
    return { response: v1Err(req, "not_found", "Aparelho não encontrado.", 404) };
  }
  return { device };
}

export async function parseV1Body<T>(
  req: Request,
  schema: ZodSchema<T>,
): Promise<{ data: T; raw: unknown } | { response: NextResponse }> {
  let raw: unknown;
  try {
    raw = await req.json();
  } catch {
    return {
      response: v1Err(req, "invalid_json", "Corpo da requisição não é JSON válido.", 400),
    };
  }
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    return {
      response: v1Err(req, "validation_error", "Dados inválidos — veja details por campo.", 422, {
        fields: parsed.error.flatten().fieldErrors,
      }),
    };
  }
  return { data: parsed.data, raw };
}

/**
 * Idempotency-Key: mesma chave + mesmo corpo = mesma resposta (replay);
 * mesma chave + corpo diferente = 409 idempotency_conflict. Sem o header,
 * executa normalmente. Só respostas de sucesso (2xx) são guardadas.
 */
export async function withIdempotency(
  req: Request,
  auth: ApiV1Auth,
  rawBody: unknown,
  handler: () => Promise<{ status: number; body: unknown }>,
): Promise<NextResponse> {
  const idemKey = req.headers.get("idempotency-key")?.trim();
  if (!idemKey) {
    const { status, body } = await handler();
    return v1Ok(req, body, status);
  }
  if (idemKey.length > 200) {
    return v1Err(req, "validation_error", "Idempotency-Key longa demais (máx. 200).", 422);
  }
  const path = new URL(req.url).pathname;
  const recordId = `${auth.key.orgId}:${req.method}:${path}:${idemKey}`;
  const requestHash = createHash("sha256")
    .update(JSON.stringify(rawBody ?? null))
    .digest("hex");
  const existing = getIdempotencyRecord(recordId);
  if (existing) {
    if (existing.requestHash !== requestHash) {
      return v1Err(
        req,
        "idempotency_conflict",
        "Esta Idempotency-Key já foi usada com um corpo diferente. Use uma chave nova para uma operação nova.",
        409,
      );
    }
    const res = v1Ok(req, JSON.parse(existing.responseJson), existing.status);
    res.headers.set("Idempotency-Replayed", "true");
    return res;
  }
  const { status, body } = await handler();
  if (status >= 200 && status < 300) {
    saveIdempotencyRecord({
      id: recordId,
      requestHash,
      status,
      responseJson: JSON.stringify(body),
      createdAt: new Date().toISOString(),
    });
  }
  return v1Ok(req, body, status);
}

export interface Pagination {
  page: number;
  pageSize: number;
}

export function parsePagination(req: Request): Pagination {
  const url = new URL(req.url);
  const page = Math.max(1, Number(url.searchParams.get("page") ?? 1) || 1);
  const pageSize = Math.min(
    100,
    Math.max(1, Number(url.searchParams.get("pageSize") ?? 20) || 20),
  );
  return { page, pageSize };
}

export function paginate<T>(items: T[], { page, pageSize }: Pagination) {
  const total = items.length;
  const start = (page - 1) * pageSize;
  return {
    data: items.slice(start, start + pageSize),
    pagination: { page, pageSize, total, totalPages: Math.max(1, Math.ceil(total / pageSize)) },
  };
}

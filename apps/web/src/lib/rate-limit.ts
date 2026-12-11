// Rate limit em memória por IP (suficiente para o MVP; em produção,
// trocar por um limitador distribuído). Padrão: 20 requisições/minuto.
// O balde vive em `globalThis` como o store e as sessões: no `next dev`,
// compilar uma rota reavalia os módulos e um Map no nível do módulo
// seria zerado junto com os limites.
const buckets = getGlobalBuckets();

function getGlobalBuckets(): Map<string, { count: number; resetAt: number }> {
  const g = globalThis as unknown as {
    __desengavetaRateLimit?: Map<string, { count: number; resetAt: number }>;
  };
  return (g.__desengavetaRateLimit ??= new Map());
}

export interface RateLimitResult {
  ok: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function rateLimit(
  key: string,
  limit = 20,
  windowMs = 60_000,
): RateLimitResult {
  const now = Date.now();
  const bucket = buckets.get(key);
  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });
    return { ok: true, remaining: limit - 1, retryAfterSeconds: 0 };
  }
  if (bucket.count >= limit) {
    return {
      ok: false,
      remaining: 0,
      retryAfterSeconds: Math.ceil((bucket.resetAt - now) / 1000),
    };
  }
  bucket.count += 1;
  return { ok: true, remaining: limit - bucket.count, retryAfterSeconds: 0 };
}

export function clientIp(req: Request): string {
  const forwarded = req.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return req.headers.get("x-real-ip") ?? "unknown";
}

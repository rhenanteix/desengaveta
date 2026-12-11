// Logs estruturados (uma linha JSON por evento) SEM dados pessoais.
// IMEI, e-mail, nome, telefone, documento e segredos são redigidos por
// chave e por padrão (e-mail e sequência de 15 dígitos) antes de sair.
// Nunca passe payloads de negócio com PII para o logger.
const SENSITIVE_KEY =
  /(imei|e-?mail|name|nome|phone|whatsapp|token|secret|password|senha|authorization|cookie|cnpj|cpf|document)/i;
const EMAIL_RE = /[\w.+-]+@[\w-]+\.[\w.]+/g;
const IMEI_RE = /\b\d{15}\b/g;

export function redactValue(value: unknown, depth = 0): unknown {
  if (depth > 6) return "[truncated]";
  if (typeof value === "string") {
    return value.replace(EMAIL_RE, "[email]").replace(IMEI_RE, "[imei]");
  }
  if (Array.isArray(value)) return value.map((v) => redactValue(v, depth + 1));
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      out[key] = SENSITIVE_KEY.test(key) ? "[REDACTED]" : redactValue(v, depth + 1);
    }
    return out;
  }
  return value;
}

type Level = "info" | "warn" | "error";

function emit(level: Level, msg: string, context?: Record<string, unknown>): void {
  const line = JSON.stringify({
    ts: new Date().toISOString(),
    level,
    service: "desengaveta-web",
    msg,
    ...(context ? { context: redactValue(context) } : {}),
  });
  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
}

export const logger = {
  info: (msg: string, context?: Record<string, unknown>) => emit("info", msg, context),
  warn: (msg: string, context?: Record<string, unknown>) => emit("warn", msg, context),
  error: (msg: string, context?: Record<string, unknown>) => emit("error", msg, context),
};

/**
 * Interfaces de integração + implementações mock/manuais.
 *
 * Princípio: toda integração externa vive atrás de uma interface. Nada aqui
 * é obrigatório para rodar o projeto: os mocks bastam para desenvolvimento,
 * testes e demonstração. Para escrever um novo plugin, implemente a interface
 * correspondente e registre-o no ponto de composição da aplicação (ver README).
 */

// ---------------------------------------------------------------------------
// IMEI
// ---------------------------------------------------------------------------

/** Valida o formato e o dígito verificador (Luhn) de um IMEI. */
export function validateImeiLuhn(imei: string): boolean {
  const digits = imei.replace(/\D/g, "");
  if (digits.length !== 15) return false;
  let sum = 0;
  // Luhn: da direita para a esquerda, dobra-se um dígito sim, outro não.
  for (let i = digits.length - 1, double = false; i >= 0; i--, double = !double) {
    let n = Number(digits[i]);
    if (double) {
      n *= 2;
      if (n > 9) n -= 9;
    }
    sum += n;
  }
  return sum % 10 === 0;
}

/** Formata um IMEI de 15 dígitos como `XXXX XXXX XXXX XXX`. */
export function formatImei(imei: string): string {
  const digits = imei.replace(/\D/g, "");
  if (digits.length !== 15) return imei;
  return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)} ${digits.slice(12)}`;
}

export type ImeiStatus = "clean" | "blocked" | "unknown";

export interface ImeiCheckResult {
  valid: boolean;
  status: ImeiStatus;
  details?: string;
}

export interface ImeiChecker {
  check(imei: string): Promise<ImeiCheckResult>;
}

/**
 * Mock: valida o Luhn e simula estados. IMEI terminado em 0 (e Luhn-válido)
 * simula um aparelho com restrição. Nunca chama serviço externo.
 */
export class MockImeiChecker implements ImeiChecker {
  async check(imei: string): Promise<ImeiCheckResult> {
    const digits = imei.replace(/\D/g, "");
    if (!validateImeiLuhn(imei)) {
      return { valid: false, status: "unknown", details: "IMEI inválido (formato ou dígito verificador)." };
    }
    if (digits.endsWith("0")) {
      return { valid: true, status: "blocked", details: "Simulação: IMEI com restrição." };
    }
    return { valid: true, status: "clean", details: "Simulação: IMEI sem restrição conhecida." };
  }
}

// ---------------------------------------------------------------------------
// Pagamento (manual)
// ---------------------------------------------------------------------------

export interface ManualPaymentInput {
  lotId: string;
  orgId: string;
  amountBrl: number;
  reference?: string;
  paidAt?: string;
}

export interface ManualPaymentResult {
  reference: string;
  recordedAt: string;
}

export interface PaymentProvider {
  recordManualPayment(input: ManualPaymentInput): Promise<ManualPaymentResult>;
}

/**
 * Pagamento manual: o admin registra um pagamento feito fora da plataforma
 * (ex.: transferência), com referência e data. Não movimenta dinheiro.
 */
export class ManualPaymentProvider implements PaymentProvider {
  async recordManualPayment(input: ManualPaymentInput): Promise<ManualPaymentResult> {
    return {
      reference: input.reference ?? `PAY-${input.lotId}-${Date.now()}`,
      recordedAt: input.paidAt ?? new Date().toISOString(),
    };
  }
}

// ---------------------------------------------------------------------------
// Logística (manual)
// ---------------------------------------------------------------------------

export interface PickupInput {
  lotId: string;
  orgId: string;
  address: string;
  scheduledAt?: string;
}

export interface PickupResult {
  pickupId: string;
  scheduledAt: string;
}

export interface SealInput {
  lotId: string;
  sealCode: string;
  volumeCount: number;
}

export interface LogisticsProvider {
  schedulePickup(input: PickupInput): Promise<PickupResult>;
  registerSeal(input: SealInput): Promise<{ ok: boolean; sealCode: string; volumeCount: number }>;
}

/** Logística manual: agenda a coleta e registra lacre/volume sem transportadora. */
export class ManualLogisticsProvider implements LogisticsProvider {
  async schedulePickup(input: PickupInput): Promise<PickupResult> {
    return {
      pickupId: `PICKUP-${input.lotId}-${Date.now()}`,
      scheduledAt: input.scheduledAt ?? new Date().toISOString(),
    };
  }

  async registerSeal(input: SealInput): Promise<{ ok: boolean; sealCode: string; volumeCount: number }> {
    return { ok: true, sealCode: input.sealCode, volumeCount: input.volumeCount };
  }
}

// ---------------------------------------------------------------------------
// Mensagens / notificações
// ---------------------------------------------------------------------------

export interface NotifyResult {
  sent: boolean;
  channel: string;
}

/** Mensagem de notificação em forma de objeto (alternativa a `send(to, subject, body)`). */
export interface NotifyMessage {
  to?: string;
  channel?: string;
  subject?: string;
  text?: string;
  body?: string;
}

export interface Notifier {
  send(to: string, subject: string, body: string): Promise<NotifyResult>;
  send(message: NotifyMessage): Promise<NotifyResult>;
}

function normalizeMessage(
  toOrMessage: string | NotifyMessage,
  subject?: string,
  body?: string,
): { to: string; subject: string; body: string } {
  if (typeof toOrMessage === "object") {
    return {
      to: toOrMessage.to ?? `channel:${toOrMessage.channel ?? "general"}`,
      subject: toOrMessage.subject ?? "Notificação",
      body: toOrMessage.body ?? toOrMessage.text ?? JSON.stringify(toOrMessage),
    };
  }
  return { to: toOrMessage, subject: subject ?? "Notificação", body: body ?? "" };
}

export interface SentMessage {
  to: string;
  subject: string;
  body: string;
  at: string;
}

/** Notificador de console: guarda as mensagens em memória (útil em testes). */
export class ConsoleNotifier implements Notifier {
  readonly sentMessages: SentMessage[] = [];

  async send(to: string, subject: string, body: string): Promise<NotifyResult>;
  async send(message: NotifyMessage): Promise<NotifyResult>;
  async send(
    toOrMessage: string | NotifyMessage,
    subject?: string,
    body?: string,
  ): Promise<NotifyResult> {
    const { to, subject: normalizedSubject, body: normalizedBody } = normalizeMessage(
      toOrMessage,
      subject,
      body,
    );
    this.sentMessages.push({ to, subject: normalizedSubject, body: normalizedBody, at: new Date().toISOString() });
    process.stdout.write(`[notifier] to=${to} subject=${normalizedSubject}\n`);
    return { sent: true, channel: "console" };
  }
}

export interface ResendNotifierOptions {
  apiKey?: string;
  from?: string;
  fallback?: Notifier;
}

/**
 * Notificador por e-mail. Usa a API do Resend quando `RESEND_API_KEY` (ou
 * `apiKey` explícita) está presente; caso contrário, usa o fallback de
 * console. Nunca falha alto por falta de chave.
 */
export class ResendNotifier implements Notifier {
  private readonly apiKey: string | undefined;
  private readonly from: string;
  private readonly fallback: Notifier;

  constructor(options: ResendNotifierOptions = {}) {
    this.apiKey = options.apiKey ?? process.env["RESEND_API_KEY"];
    this.from = options.from ?? "Desengaveta <contato@desengaveta.example>";
    this.fallback = options.fallback ?? new ConsoleNotifier();
  }

  async send(to: string, subject: string, body: string): Promise<NotifyResult>;
  async send(message: NotifyMessage): Promise<NotifyResult>;
  async send(
    toOrMessage: string | NotifyMessage,
    subject?: string,
    body?: string,
  ): Promise<NotifyResult> {
    const { to, subject: normalizedSubject, body: normalizedBody } = normalizeMessage(
      toOrMessage,
      subject,
      body,
    );
    if (!this.apiKey) return this.fallback.send(to, normalizedSubject, normalizedBody);
    try {
      const response = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${this.apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from: this.from, to, subject: normalizedSubject, text: normalizedBody }),
      });
      if (!response.ok) return this.fallback.send(to, normalizedSubject, normalizedBody);
      return { sent: true, channel: "resend" };
    } catch {
      return this.fallback.send(to, normalizedSubject, normalizedBody);
    }
  }
}

// ---------------------------------------------------------------------------
// Armazenamento de arquivos
// ---------------------------------------------------------------------------

export interface StoredObject {
  key: string;
  url?: string;
}

export interface FileStorage {
  put(key: string, body: Uint8Array | string, contentType?: string): Promise<StoredObject>;
  getUrl(key: string): Promise<string>;
  delete(key: string): Promise<void>;
}

/** Armazenamento em memória (desenvolvimento e testes). */
export class MemoryStorage implements FileStorage {
  private readonly objects = new Map<string, { body: Uint8Array | string; contentType?: string }>();

  async put(key: string, body: Uint8Array | string, contentType?: string): Promise<StoredObject> {
    this.objects.set(key, { body, contentType });
    return { key, url: await this.getUrl(key) };
  }

  async getUrl(key: string): Promise<string> {
    return `memory://${key}`;
  }

  async delete(key: string): Promise<void> {
    this.objects.delete(key);
  }

  has(key: string): boolean {
    return this.objects.has(key);
  }
}

export interface S3StorageOptions {
  endpoint?: string;
  bucket?: string;
  accessKey?: string;
  secretKey?: string;
  publicBaseUrl?: string;
}

/**
 * Armazenamento compatível com S3 (ex.: MinIO local) via HTTP, sem SDK:
 * `PUT/DELETE` com autenticação básica e URL pública configurável.
 * Só instancia quando há endpoint e bucket configurados (env `S3_ENDPOINT`,
 * `S3_BUCKET`, `S3_ACCESS_KEY`, `S3_SECRET_KEY` ou opções explícitas);
 * caso contrário, lança erro explicando o que falta.
 */
export class S3Storage implements FileStorage {
  private readonly endpoint: string;
  private readonly bucket: string;
  private readonly authHeader: string;
  private readonly publicBaseUrl: string;

  constructor(options: S3StorageOptions = {}) {
    const endpoint = options.endpoint ?? process.env["S3_ENDPOINT"];
    const bucket = options.bucket ?? process.env["S3_BUCKET"];
    const accessKey = options.accessKey ?? process.env["S3_ACCESS_KEY"];
    const secretKey = options.secretKey ?? process.env["S3_SECRET_KEY"];
    if (!endpoint || !bucket) {
      throw new Error(
        "S3Storage requer S3_ENDPOINT e S3_BUCKET (ou opções equivalentes). Sem eles, use MemoryStorage.",
      );
    }
    this.endpoint = endpoint.replace(/\/$/, "");
    this.bucket = bucket;
    this.authHeader =
      accessKey && secretKey ? `Basic ${Buffer.from(`${accessKey}:${secretKey}`).toString("base64")}` : "";
    this.publicBaseUrl = (options.publicBaseUrl ?? process.env["S3_PUBLIC_BASE_URL"] ?? this.endpoint).replace(
      /\/$/,
      "",
    );
  }

  private objectUrl(key: string): string {
    return `${this.endpoint}/${this.bucket}/${key}`;
  }

  async put(key: string, body: Uint8Array | string, contentType?: string): Promise<StoredObject> {
    const response = await fetch(this.objectUrl(key), {
      method: "PUT",
      headers: {
        ...(this.authHeader ? { Authorization: this.authHeader } : {}),
        ...(contentType ? { "Content-Type": contentType } : {}),
      },
      body,
    });
    if (!response.ok) {
      throw new Error(`Falha ao enviar ${key} para o armazenamento (HTTP ${response.status}).`);
    }
    return { key, url: await this.getUrl(key) };
  }

  async getUrl(key: string): Promise<string> {
    return `${this.publicBaseUrl}/${this.bucket}/${key}`;
  }

  async delete(key: string): Promise<void> {
    const response = await fetch(this.objectUrl(key), {
      method: "DELETE",
      headers: this.authHeader ? { Authorization: this.authHeader } : {},
    });
    if (!response.ok) {
      throw new Error(`Falha ao remover ${key} do armazenamento (HTTP ${response.status}).`);
    }
  }
}

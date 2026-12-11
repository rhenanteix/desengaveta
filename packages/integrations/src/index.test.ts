import { describe, expect, it } from "vitest";
import {
  ConsoleNotifier,
  ManualLogisticsProvider,
  ManualPaymentProvider,
  MemoryStorage,
  MockImeiChecker,
  ResendNotifier,
  S3Storage,
  formatImei,
  validateImeiLuhn,
} from "./index";

describe("validateImeiLuhn", () => {
  it("aceita IMEIs Luhn-válidos", () => {
    expect(validateImeiLuhn("490154203237518")).toBe(true);
    expect(validateImeiLuhn("356938035643809")).toBe(true);
    expect(validateImeiLuhn("100000000000090")).toBe(true);
  });

  it("rejeita dígito verificador errado, tamanho errado e não-dígitos", () => {
    expect(validateImeiLuhn("490154203237519")).toBe(false); // último dígito trocado
    expect(validateImeiLuhn("49015420323751")).toBe(false); // 14 dígitos
    expect(validateImeiLuhn("4901542032375180")).toBe(false); // 16 dígitos
    expect(validateImeiLuhn("")).toBe(false);
    expect(validateImeiLuhn("abcdefghijklmno")).toBe(false);
  });

  it("ignora separadores ao validar", () => {
    expect(validateImeiLuhn("4901 5420 3237 518")).toBe(true);
  });
});

describe("formatImei", () => {
  it("formata em grupos 4-4-4-3", () => {
    expect(formatImei("490154203237518")).toBe("4901 5420 3237 518");
  });

  it("devolve o original quando não tem 15 dígitos", () => {
    expect(formatImei("123")).toBe("123");
  });
});

describe("MockImeiChecker", () => {
  const checker = new MockImeiChecker();

  it("IMEI válido sem restrição -> clean", async () => {
    const result = await checker.check("490154203237518");
    expect(result.valid).toBe(true);
    expect(result.status).toBe("clean");
    expect(result.details).toContain("sem restrição");
  });

  it("IMEI válido terminado em 0 -> blocked (simulação)", async () => {
    await expect(checker.check("100000000000090")).resolves.toMatchObject({ valid: true, status: "blocked" });
  });

  it("IMEI inválido -> valid false, status unknown", async () => {
    await expect(checker.check("490154203237519")).resolves.toMatchObject({ valid: false, status: "unknown" });
  });
});

describe("ManualPaymentProvider", () => {
  it("registra pagamento manual com referência (informada ou gerada)", async () => {
    const provider = new ManualPaymentProvider();
    const withRef = await provider.recordManualPayment({
      lotId: "lot-1",
      orgId: "org-1",
      amountBrl: 1500,
      reference: "TED-123",
      paidAt: "2026-12-10T10:00:00.000Z",
    });
    expect(withRef).toEqual({ reference: "TED-123", recordedAt: "2026-12-10T10:00:00.000Z" });

    const generated = await provider.recordManualPayment({ lotId: "lot-1", orgId: "org-1", amountBrl: 1500 });
    expect(generated.reference).toContain("lot-1");
    expect(typeof generated.recordedAt).toBe("string");
  });
});

describe("ManualLogisticsProvider", () => {
  it("agenda coleta e registra lacre/volume", async () => {
    const provider = new ManualLogisticsProvider();
    const pickup = await provider.schedulePickup({
      lotId: "lot-1",
      orgId: "org-1",
      address: "Rua Exemplo, 100 — Registro/SP",
      scheduledAt: "2026-12-12T09:00:00.000Z",
    });
    expect(pickup.pickupId).toContain("lot-1");
    expect(pickup.scheduledAt).toBe("2026-12-12T09:00:00.000Z");

    await expect(
      provider.registerSeal({ lotId: "lot-1", sealCode: "LACRE-42", volumeCount: 3 }),
    ).resolves.toEqual({ ok: true, sealCode: "LACRE-42", volumeCount: 3 });
  });
});

describe("notificadores", () => {
  it("ConsoleNotifier guarda as mensagens enviadas", async () => {
    const notifier = new ConsoleNotifier();
    const result = await notifier.send("cliente@example.com", "Assunto", "Corpo");
    expect(result).toEqual({ sent: true, channel: "console" });
    expect(notifier.sentMessages).toHaveLength(1);
    expect(notifier.sentMessages[0]).toMatchObject({ to: "cliente@example.com", subject: "Assunto" });
  });

  it("ConsoleNotifier aceita também um único objeto de mensagem", async () => {
    const notifier = new ConsoleNotifier();
    const result = await notifier.send({ channel: "lead", subject: "Novo lead", text: "lead@example.com" });
    expect(result).toEqual({ sent: true, channel: "console" });
    expect(notifier.sentMessages[0]).toMatchObject({
      to: "channel:lead",
      subject: "Novo lead",
      body: "lead@example.com",
    });
  });

  it("ResendNotifier sem chave usa o fallback de console", async () => {
    const fallback = new ConsoleNotifier();
    const notifier = new ResendNotifier({ fallback });
    const result = await notifier.send("cliente@example.com", "Assunto", "Corpo");
    expect(result).toEqual({ sent: true, channel: "console" });
    expect(fallback.sentMessages).toHaveLength(1);
  });
});

describe("armazenamento", () => {
  it("MemoryStorage guarda, resolve URL e remove", async () => {
    const storage = new MemoryStorage();
    const stored = await storage.put("laudos/rep-1.pdf", "conteúdo", "application/pdf");
    expect(stored.key).toBe("laudos/rep-1.pdf");
    expect(storage.has("laudos/rep-1.pdf")).toBe(true);
    expect(await storage.getUrl("laudos/rep-1.pdf")).toBe("memory://laudos/rep-1.pdf");
    await storage.delete("laudos/rep-1.pdf");
    expect(storage.has("laudos/rep-1.pdf")).toBe(false);
  });

  it("S3Storage sem endpoint/bucket lança erro explicativo", () => {
    const env = { ...process.env };
    delete process.env["S3_ENDPOINT"];
    delete process.env["S3_BUCKET"];
    try {
      expect(() => new S3Storage()).toThrow(/S3_ENDPOINT e S3_BUCKET/);
    } finally {
      process.env = env;
    }
  });

  it("S3Storage com configuração instancia e gera URL pública", async () => {
    const storage = new S3Storage({
      endpoint: "http://localhost:9000",
      bucket: "desengaveta",
      accessKey: "minio",
      secretKey: "minio123",
    });
    expect(await storage.getUrl("fotos/a.jpg")).toBe("http://localhost:9000/desengaveta/fotos/a.jpg");
  });
});

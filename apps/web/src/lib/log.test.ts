// Redação de dados pessoais em logs (Fase 3.1): IMEI/e-mail/nome/chaves
// sensíveis nunca devem aparecer em logs estruturados.
import { describe, it, expect } from "vitest";
import { redactValue } from "./log";

describe("redactValue", () => {
  it("redige chaves sensíveis em objetos aninhados", () => {
    const out = redactValue({
      imei: "490154203237518",
      user: { email: "a@b.com", name: "Fulano" },
      lotCode: "LOTE-2026-001",
      count: 3,
    }) as Record<string, unknown>;
    expect(out.imei).toBe("[REDACTED]");
    expect((out.user as Record<string, unknown>).email).toBe("[REDACTED]");
    expect((out.user as Record<string, unknown>).name).toBe("[REDACTED]");
    expect(out.lotCode).toBe("LOTE-2026-001");
    expect(out.count).toBe(3);
  });

  it("redige e-mail e IMEI dentro de strings livres", () => {
    const out = redactValue("falha para fulano@exemplo.com imei 490154203237518") as string;
    expect(out).not.toContain("fulano@exemplo.com");
    expect(out).not.toContain("490154203237518");
  });

  it("preserva arrays e valores primitivos", () => {
    expect(redactValue([1, "ok", true])).toEqual([1, "ok", true]);
    expect(redactValue(null)).toBeNull();
  });
});

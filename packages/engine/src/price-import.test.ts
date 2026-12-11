import { describe, expect, it } from "vitest";
import { importPricesCsv, parseCsv } from "./price-import.js";

const HEADER =
  "brand,model,storage_gb,grade,resale_expected_brl,source,collected_at,collected_by,review_status,reviewed_by,notes";

function rows(overrides: Partial<Record<string, string>> = {}): string {
  const values: Record<string, string> = {
    G1: "1000",
    G2: "880",
    G3: "740",
    G4: "580",
    G5: "380",
  };
  return Object.entries(values)
    .map(([grade, price]) =>
      [
        overrides.brand ?? "MarcaX",
        overrides.model ?? "Modelo Y",
        "128",
        grade,
        overrides[grade] ?? price,
        overrides.source ?? "levantamento em lojas parceiras",
        overrides.collected_at ?? "2026-12-01",
        overrides.collected_by ?? "coletor-1",
        overrides.review_status ?? "approved",
        overrides.reviewed_by ?? "revisor-1",
        "",
      ].join(","),
    )
    .join("\n");
}

const today = new Date("2026-12-11T12:00:00Z");

describe("importPricesCsv", () => {
  it("gera tabela verificada quando tudo está aprovado e revisado", () => {
    const result = importPricesCsv(`${HEADER}\n${rows()}`, { today });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.table.verified).toBe(true);
    expect(result.table.source).not.toBe("sample");
    expect(result.table.models).toHaveLength(1);
    expect(result.table.models[0]!.resale_expected_brl.G3).toBe(740);
    expect(result.table.provenance).toHaveLength(5);
    expect(result.table.provenance[0]!.collected_by).toBe("coletor-1");
  });

  it("rejeita registro sem fonte", () => {
    const result = importPricesCsv(`${HEADER}\n${rows({ source: "" })}`, {
      today,
    });
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.errors.some((e) => e.message.includes("source"))).toBe(true);
  });

  it("rejeita fonte 'sample' e data futura ou ausente", () => {
    expect(
      importPricesCsv(`${HEADER}\n${rows({ source: "sample" })}`, { today }).ok,
    ).toBe(false);
    expect(
      importPricesCsv(`${HEADER}\n${rows({ collected_at: "2027-01-01" })}`, {
        today,
      }).ok,
    ).toBe(false);
    expect(
      importPricesCsv(`${HEADER}\n${rows({ collected_at: "" })}`, { today }).ok,
    ).toBe(false);
  });

  it("aprovado sem revisor é rejeitado; rascunho gera base não verificada", () => {
    expect(
      importPricesCsv(`${HEADER}\n${rows({ reviewed_by: "" })}`, { today }).ok,
    ).toBe(false);
    const draft = importPricesCsv(
      `${HEADER}\n${rows({ review_status: "draft", reviewed_by: "" })}`,
      { today },
    );
    expect(draft.ok).toBe(true);
    if (draft.ok) expect(draft.table.verified).toBe(false);
  });

  it("rejeita grade faltando, duplicidade e preço não monotônico", () => {
    const partial = `${HEADER}\n${rows().split("\n").slice(0, 4).join("\n")}`;
    expect(importPricesCsv(partial, { today }).ok).toBe(false);
    const dup = `${HEADER}\n${rows()}\n${rows().split("\n")[0]}`;
    expect(importPricesCsv(dup, { today }).ok).toBe(false);
    expect(
      importPricesCsv(`${HEADER}\n${rows({ G4: "900" })}`, { today }).ok,
    ).toBe(false);
  });

  it("aceita valor em formato brasileiro e fonte entre aspas", () => {
    const csv = `${HEADER}\n${rows({ G1: '"1.000,50"', source: '"loja A, centro"' })}`;
    const result = importPricesCsv(csv, { today });
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.table.models[0]!.resale_expected_brl.G1).toBe(1000.5);
    }
  });
});

describe("parseCsv", () => {
  it("lida com CRLF e linhas vazias", () => {
    expect(parseCsv("a,b\r\n1,2\r\n\r\n")).toEqual([
      ["a", "b"],
      ["1", "2"],
    ]);
  });
});

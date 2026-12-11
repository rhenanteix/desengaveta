// Persistência: snapshot do store faz round-trip (é o que vai para o
// Postgres) e o espelho relacional de leads mapeia os campos da landing.
import { describe, it, expect, beforeEach } from "vitest";
import {
  createLead,
  createLot,
  findUserByEmail,
  listLeads,
  listLotsForUser,
  resetStore,
  restoreStore,
  serializeStore,
} from "./store";
import { leadRow, persistenceMode } from "./persistence";

const consent = {
  text: "Concordo em receber contato sobre o Desengaveta.",
  version: "1",
  at: new Date().toISOString(),
};

describe("snapshot do store", () => {
  beforeEach(() => resetStore());

  it("round-trip preserva leads, lotes e organizações", () => {
    const company = findUserByEmail("company@exemplo.com.br")!;
    createLead({
      kind: "newsletter",
      email: "ana@exemplo.com.br",
      consent,
    });
    const lot = createLot(company.orgId, "Lote persistido", company);
    const snapshot = JSON.parse(JSON.stringify(serializeStore()));

    resetStore();
    expect(listLeads()).toHaveLength(0);

    restoreStore(snapshot);
    expect(listLeads().map((l) => l.email)).toContain("ana@exemplo.com.br");
    expect(listLotsForUser(company).map((l) => l.id)).toContain(lot.id);
    // Isolamento continua: outra empresa não vê o lote restaurado.
    const buyer = findUserByEmail("comprador@exemplo.com.br")!;
    expect(listLotsForUser(buyer).map((l) => l.id)).not.toContain(lot.id);
  });

  it("sem DATABASE_URL o modo é memória (dev/demo sinalizado)", () => {
    if (!process.env.DATABASE_URL) {
      expect(persistenceMode()).toBe("memory");
    }
  });
});

describe("espelho relacional de leads", () => {
  beforeEach(() => resetStore());

  it("mapeia contato e newsletter para a tabela leads", () => {
    const contact = createLead({
      kind: "contact",
      audience: "company",
      name: "Ana",
      email: "ana@empresa.com.br",
      notes: "Temos 80 aparelhos parados.",
      consent,
    });
    const row = leadRow(contact);
    expect(row.type).toBe("contact");
    expect(row.audience).toBe("company");
    expect(row.message).toBe("Temos 80 aparelhos parados.");
    expect(row.consentVersion).toBe("1");

    const newsletter = createLead({
      kind: "newsletter",
      email: "bia@exemplo.com.br",
      consent,
    });
    expect(leadRow(newsletter).name).toBe("");
    expect(leadRow(newsletter).message).toBeNull();
  });
});

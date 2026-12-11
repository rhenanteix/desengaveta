// Isolamento multi-tenant do store em memória (Fase 2): nenhuma
// organização lê os lotes de outra. Cobre canAccessLot, listLotsForUser
// e a fila de vistoria do parceiro.
import { describe, it, expect, beforeEach } from "vitest";
import {
  assignPartner,
  createLead,
  listLeads,
  canAccessLot,
  createLot,
  createOrg,
  inviteUser,
  listInspectionQueue,
  listLotsForUser,
  resetStore,
  type SessionUser,
} from "./store";

function company(name: string): { orgId: string; user: SessionUser } {
  const org = createOrg(name, "company", `${name}@exemplo.com.br`);
  const user = inviteUser(org.id, name, `${name}@exemplo.com.br`, "company")!;
  return { orgId: org.id, user };
}

describe("isolamento multi-tenant", () => {
  beforeEach(() => {
    resetStore();
  });

  it("empresa B não vê nem acessa o lote da empresa A", () => {
    const a = company("Empresa A");
    const b = company("Empresa B");
    const lotA = createLot(a.orgId, "Lote A", a.user);

    expect(canAccessLot(a.user, lotA)).toBe(true);
    expect(canAccessLot(b.user, lotA)).toBe(false);
    expect(listLotsForUser(a.user).map((l) => l.id)).toContain(lotA.id);
    expect(listLotsForUser(b.user).map((l) => l.id)).not.toContain(lotA.id);
  });

  it("admin (plataforma) vê todos os lotes; comprador não vê lote em rascunho", () => {
    const a = company("Empresa A");
    const lotA = createLot(a.orgId, "Lote A", a.user);
    const admin = inviteUser(
      createOrg("Plataforma", "platform", "admin@desengaveta.dev").id,
      "Admin",
      "admin@desengaveta.dev",
      "admin",
    )!;
    const buyerOrg = createOrg("Recondiciona+", "buyer", "comprador@exemplo.com.br");
    const buyer = inviteUser(buyerOrg.id, "Comprador", "comprador@exemplo.com.br", "buyer")!;

    expect(canAccessLot(admin, lotA)).toBe(true);
    expect(listLotsForUser(admin).map((l) => l.id)).toContain(lotA.id);
    expect(canAccessLot(buyer, lotA)).toBe(false);
    expect(listLotsForUser(buyer).map((l) => l.id)).not.toContain(lotA.id);
  });

  it("parceiro só vê o lote depois de atribuído", () => {
    const a = company("Empresa A");
    const lotA = createLot(a.orgId, "Lote A", a.user);
    const partnerOrg = createOrg("Vistoria Parceira", "partner", "parceiro@exemplo.com.br");
    const partner = inviteUser(partnerOrg.id, "Parceiro", "parceiro@exemplo.com.br", "partner")!;

    expect(canAccessLot(partner, lotA)).toBe(false);
    expect(listInspectionQueue(partner)).toHaveLength(0);

    assignPartner(lotA.id, a.user, partnerOrg.id);
    expect(canAccessLot(partner, lotA)).toBe(true);
  });
});

describe("leads da landing (contato e newsletter)", () => {
  beforeEach(() => {
    resetStore();
  });

  const consent = {
    text: "Concordo com o uso dos meus dados para contato sobre o Desengaveta.",
    version: "2026-12-11-v1",
    at: new Date().toISOString(),
  };

  it("grava contato com audiência e mensagem, visível na listagem do admin", () => {
    const lead = createLead({
      kind: "contact",
      audience: "company",
      name: "Gestora Teste",
      email: "gestora@exemplo.com.br",
      notes: "Temos 80 celulares parados.",
      consent,
    });
    const listed = listLeads().find((l) => l.id === lead.id);
    expect(listed?.kind).toBe("contact");
    expect(listed?.audience).toBe("company");
    expect(listed?.consent.version).toBe("2026-12-11-v1");
  });

  it("grava newsletter só com e-mail e consentimento", () => {
    const lead = createLead({
      kind: "newsletter",
      email: "curiosa@exemplo.com.br",
      consent,
    });
    expect(listLeads().some((l) => l.id === lead.id && l.kind === "newsletter")).toBe(true);
  });
});

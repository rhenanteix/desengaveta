// Isolamento multi-tenant do store em memória (Fase 2): nenhuma
// organização lê os lotes de outra. Cobre canAccessLot, listLotsForUser
// e a fila de vistoria do parceiro.
import { describe, it, expect, beforeEach } from "vitest";
import {
  assignLotToRound,
  assignPartner,
  createLead,
  listLeads,
  canAccessLot,
  createLot,
  createOrg,
  createPilotRound,
  getPilotRound,
  importDevices,
  inviteUser,
  listInspectionQueue,
  listLotsForUser,
  listPilotRounds,
  resetStore,
  submitLot,
  type SessionUser,
} from "./store";

function adminUser(): SessionUser {
  const org = createOrg("Plataforma", "platform", "admin@desengaveta.dev");
  return inviteUser(org.id, "Admin", "admin@desengaveta.dev", "admin")!;
}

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

describe("rodadas do piloto e congelamento de versões (Fase 3.3)", () => {
  beforeEach(() => {
    resetStore();
  });

  const roundInput = {
    name: "Rodada 1",
    objective: "Medir divergência declarado × constatado",
    hypothesis: "H1: divergência de grade ≤ 20%",
    owner: "admin@desengaveta.dev",
    changeDescription: "Primeira rodada real: questionário atual, tabela vigente.",
  };

  it("admin cria rodada com snapshot copiado; sem descrição da mudança, recusa", () => {
    const admin = adminUser();
    expect(() => createPilotRound({ ...roundInput, changeDescription: "  " }, admin)).toThrow(
      /mudança/,
    );
    const round = createPilotRound(roundInput, admin);
    expect(round.status).toBe("ACTIVE");
    expect(round.snapshot.pricingConfigVersion).toBeTruthy();
    expect(round.snapshot.priceTableVersion).toBeTruthy();
    expect(round.snapshot.pricingConfig).toBeTruthy();
    expect(getPilotRound(round.id)?.id).toBe(round.id);
    expect(listPilotRounds().map((r) => r.id)).toContain(round.id);
  });

  it("empresa não cria rodada", () => {
    const a = company("Empresa A");
    expect(() => createPilotRound(roundInput, a.user)).toThrow(/admin/);
  });

  it("lote nasce com snapshot da rodada, congela no envio e não troca depois", () => {
    const admin = adminUser();
    const a = company("Empresa A");
    const round = createPilotRound(roundInput, admin);
    const lot = createLot(a.orgId, "Lote rodada 1", a.user, { pilotRoundId: round.id });
    expect(lot.pilotRoundId).toBe(round.id);
    expect(lot.snapshot?.pricingConfigVersion).toBe(round.snapshot.pricingConfigVersion);
    expect(lot.frozenVersions).toBeUndefined();

    importDevices(
      lot.id,
      [
        {
          imei: "490154203237518",
          brand: "Apple",
          model: "iPhone 13",
          storageGb: 128,
          mdmStatus: "unlocked",
        },
      ],
      a.user,
    );
    const submitted = submitLot(lot.id, a.user);
    expect(submitted.frozenVersions?.pilotRoundId).toBe(round.id);
    expect(submitted.frozenVersions?.priceTableVersion).toBe(round.snapshot.priceTableVersion);
    expect(submitted.frozenVersions?.frozenAt).toBeTruthy();

    const round2 = createPilotRound({ ...roundInput, name: "Rodada 2" }, admin);
    expect(() => assignLotToRound(lot.id, round2.id, admin)).toThrow(/congelado/);
  });

  it("rodada sintética de demonstração existe no seed e lote demo é sintético", () => {
    const rounds = listPilotRounds();
    expect(rounds.some((r) => r.isSynthetic)).toBe(true);
    const a = company("Empresa A");
    void a;
    const demoRound = rounds.find((r) => r.isSynthetic)!;
    const lot = createLot(
      "org-company",
      "Lote sintético",
      {
        id: "user-company",
        name: "Empresa Exemplo",
        email: "company@exemplo.com.br",
        orgId: "org-company",
        orgType: "company",
        role: "company",
      },
      { pilotRoundId: demoRound.id, isSynthetic: true },
    );
    expect(lot.isSynthetic).toBe(true);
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

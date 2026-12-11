// Isolamento multi-tenant do store em memória (Fase 2): nenhuma
// organização lê os lotes de outra. Cobre canAccessLot, listLotsForUser
// e a fila de vistoria do parceiro.
import { describe, it, expect, beforeEach } from "vitest";
import {
  assignPartner,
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

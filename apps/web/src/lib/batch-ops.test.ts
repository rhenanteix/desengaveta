// Operação B2B (M1–M4): slug/hash do lote, faixa de pré-cotação G3–G1,
// bateria % na bancada, certificado NIST por lote, ledger pós-settlement
// alimentando o Índice Desengaveta e ingestão CSV (aliases + fuzzy + Luhn).
import { describe, it, expect, beforeEach } from "vitest";
import {
  assignPartner,
  computePrequote,
  createLot,
  createOrg,
  decidePrequote,
  decideProposal,
  findInspectionByReportHash,
  generateFinalProposal,
  getBatchCertificateByHash,
  getDesengavetaIndex,
  getDevicesOfLot,
  getLotBySlug,
  importDevices,
  inviteUser,
  issueBatchCertificate,
  listTransactions,
  markPrequoted,
  maskImei,
  modelKeyOf,
  opsStatusOfLot,
  receiveDevices,
  resetStore,
  runQuoteForDevice,
  saveInspection,
  scheduleCollection,
  settleLot,
  submitLot,
  type InspectionInput,
  type SessionUser,
} from "./store";
import { parseLotCsv, rowsToDevices } from "./csv";
import { loadPrices } from "./prices";

const IMEI_1 = "490154203237518"; // iPhone 13 (válido por Luhn; template)
const IMEI_2 = "356938035643809"; // Galaxy A54 (válido por Luhn; template)

function mkUser(name: string, type: "company" | "partner" | "buyer" | "platform", role: SessionUser["role"]) {
  const org = createOrg(name, type, `${name}@exemplo.com.br`);
  const user = inviteUser(org.id, name, `${name}@exemplo.com.br`, role)!;
  return { orgId: org.id, user };
}

function inspectionInput(imei: string, over: Partial<InspectionInput> = {}): InspectionInput {
  return {
    gradesByArea: {
      screen: "G2", body: "G2", edges: "G2", cameras: "G2",
      battery: "G2", functions: "G2", accessories: "G2",
    },
    tests: { touch: true, wifi: true },
    photos: ["https://example.com/foto.jpg"],
    imeiRead: imei,
    locks: { icloud: false, google: false, mdm: false },
    replacedParts: false,
    liquidDamage: false,
    wiped: true,
    inspectorName: "Técnica Ana",
    ...over,
  };
}

/** Monta lote com 2 aparelhos e leva até a vistoria (recebido + parceiro atribuído). */
function setupInspectedLot() {
  const company = mkUser("Empresa Frota", "company", "company");
  const partner = mkUser("Vistoria Parceira", "partner", "partner");
  const admin = mkUser("Plataforma Ops", "platform", "admin");
  const lot = createLot(company.orgId, "Frota 2026 — troca", company.user);
  importDevices(
    lot.id,
    [
      { imei: IMEI_1, brand: "Apple", model: "iPhone 13", storageGb: 128, mdmStatus: "unlocked" },
      { imei: IMEI_2, brand: "Samsung", model: "Galaxy A54", storageGb: 128, mdmStatus: "unknown" },
    ],
    company.user,
  );
  submitLot(lot.id, company.user);
  computePrequote(lot.id, company.user);
  markPrequoted(lot.id, company.user);
  decidePrequote(lot.id, company.user, true);
  scheduleCollection(lot.id, admin.user, { scheduledAt: "2026-12-15T10:00:00Z" });
  assignPartner(lot.id, company.user, partner.orgId);
  const devices = getDevicesOfLot(lot.id);
  receiveDevices(
    lot.id,
    admin.user,
    devices.map((d) => ({ deviceId: d.id, imeiRead: d.imei })),
  );
  return { company, partner, admin, lot, devices: getDevicesOfLot(lot.id) };
}

describe("operação B2B — lote, faixa e bancada", () => {
  beforeEach(() => resetStore());

  it("lote nasce com slug + batchHash e resolve por slug; status operacional mapeia sem renomear enum", () => {
    const { lot } = setupInspectedLot();
    expect(lot.slug).toMatch(/frota-2026-troca-/);
    expect(lot.batchHash).toMatch(/^[0-9a-f]{64}$/);
    expect(getLotBySlug(lot.slug!)?.id).toBe(lot.id);
    expect(opsStatusOfLot(lot)).toBe("IN_INSPECTION");
  });

  it("pré-cotação sem grade declarada é a faixa [G3, G1]", () => {
    const { company, lot } = setupInspectedLot();
    const [d1] = getDevicesOfLot(lot.id);
    const g3 = runQuoteForDevice(d1, {
      screen: "fair", body: "fair", edges: "fair", cameras: "fair", battery: "fair",
      functions: "fair", locks: "none", accessories: "device_only",
      liquid: "never", replacedParts: "no",
    }, "G3");
    const g1 = runQuoteForDevice(d1, {
      screen: "excellent", body: "excellent", edges: "excellent", cameras: "excellent",
      battery: "excellent", functions: "all_ok", locks: "none", accessories: "device_only",
      liquid: "never", replacedParts: "no",
    }, "G1");
    expect(d1.prequote?.min).toBe(g3.expected);
    expect(d1.prequote?.max).toBe(g1.expected);
    expect(d1.prequote!.min).toBeLessThan(d1.prequote!.max);
    expect(company.user).toBeTruthy();
  });

  it("saúde da bateria medida (%) domina o grade da área de bateria", () => {
    const { partner, devices } = setupInspectedLot();
    const insp = saveInspection(
      devices[0].id,
      inspectionInput(devices[0].imei, {
        gradesByArea: { screen: "G1", body: "G1", edges: "G1", cameras: "G1", battery: "G1", functions: "G1", accessories: "G1" },
        batteryHealthPct: 65,
      }),
      partner.user,
      true,
    );
    expect(insp.grade).toBe("G4");
    expect(insp.batteryHealthPct).toBe(65);
  });

  it("certificado NIST do lote exige todos vistoriados+sanitizados e é público por hash", () => {
    const { partner, lot, devices } = setupInspectedLot();
    expect(() => issueBatchCertificate(lot.id, partner.user)).toThrow(/faltam 2 de 2/);

    saveInspection(devices[0].id, inspectionInput(devices[0].imei), partner.user, true);
    expect(() => issueBatchCertificate(lot.id, partner.user)).toThrow(/faltam 1 de 2/);

    saveInspection(devices[1].id, inspectionInput(devices[1].imei, { wipeMethod: "nist-800-88-clear" }), partner.user, true);
    const cert = issueBatchCertificate(lot.id, partner.user);
    expect(cert.standard).toBe("NIST 800-88");
    expect(cert.deviceCount).toBe(2);
    expect(cert.imeis).toEqual(expect.arrayContaining([IMEI_1, IMEI_2]));
    expect(getBatchCertificateByHash(cert.batchHash)?.id).toBe(cert.id);
    // Idempotente: reemitir devolve o mesmo certificado.
    expect(issueBatchCertificate(lot.id, partner.user).id).toBe(cert.id);
  });

  it("laudo público resolve por reportHash e IMEI é mascarado", () => {
    const { partner, devices } = setupInspectedLot();
    const insp = saveInspection(devices[0].id, inspectionInput(devices[0].imei), partner.user, true);
    expect(insp.reportHash).toMatch(/^[0-9a-f]{64}$/);
    expect(findInspectionByReportHash(insp.reportHash!)?.deviceId).toBe(devices[0].id);
    expect(maskImei(devices[0].imei)).toBe("490154••••••18");
  });
});

describe("operação B2B — settlement, ledger e índice", () => {
  beforeEach(() => resetStore());

  it("settlement grava transações por aparelho/grade e o índice reflete a mediana paga", () => {
    const { company, partner, admin, lot, devices } = setupInspectedLot();
    for (const d of devices) {
      saveInspection(d.id, inspectionInput(d.imei), partner.user, true);
    }
    const proposal = generateFinalProposal(lot.id, admin.user);
    decideProposal(lot.id, company.user, { accept: true });
    const settlement = settleLot(lot.id, admin.user, { paymentRef: "PIX-TESTE" });

    const txs = listTransactions();
    expect(txs).toHaveLength(2);
    expect(txs.every((t) => t.settlementId === settlement.id)).toBe(true);
    expect(opsStatusOfLot({ ...lot, state: "SETTLED" })).toBe("SOLD");

    const first = proposal.items[0];
    const index = getDesengavetaIndex(
      modelKeyOf(devices[0]),
      first.inspectedGrade ?? "G2",
    );
    expect(index).not.toBeNull();
    expect(index!.count).toBe(1);
    expect(index!.medianCents).toBe(Math.round(first.finalPrice * 100));
  });

  it("índice é null sem transações (UI mostra referência em formação)", () => {
    expect(getDesengavetaIndex("apple|iphone 13|128", "G1")).toBeNull();
  });
});

describe("operação B2B — ingestão (aliases, fuzzy, Luhn)", () => {
  beforeEach(() => resetStore());

  it("aceita colunas mínimo modelo/capacidade/imei/observacao e resolve marca embutida no modelo", () => {
    const csv = [
      "modelo,capacidade,imei,observacao",
      "Samsung Galaxy A54,128GB,356938035643809,Aparelho de frota",
      "iPhone 13,128,490154203237518,Tela original",
    ].join("\n");
    const result = parseLotCsv(csv, new Set());
    expect(result.errors.filter((e) => e.field !== "model")).toEqual([]);
    expect(result.devices).toHaveLength(2);
    expect(result.devices[0]).toMatchObject({ brand: "Samsung", model: "Galaxy A54", storageGb: 128, imeiValid: true, observation: "Aparelho de frota" });
    expect(result.devices[1]).toMatchObject({ brand: "Apple", model: "iPhone 13" });
  });

  it("rejeita IMEI com Luhn inválido e duplicado já presente no lote", () => {
    const badLuhn = rowsToDevices(
      [{ imei: "490154203237510", brand: "Apple", model: "iPhone 13", storage_gb: "128" }],
      new Set(),
    );
    expect(badLuhn.devices).toHaveLength(0);
    expect(badLuhn.errors.some((e) => e.field === "imei")).toBe(true);

    const dup = rowsToDevices(
      [{ imei: IMEI_1, brand: "Apple", model: "iPhone 13", storage_gb: "128" }],
      new Set([IMEI_1]),
    );
    expect(dup.devices).toHaveLength(0);
    expect(dup.errors.some((e) => /duplicado/i.test(e.message))).toBe(true);
  });

  it("modelo fora do catálogo entra com alerta sem preço (não bloqueia)", () => {
    const result = rowsToDevices(
      [{ imei: IMEI_1, brand: "Apple", model: "iPhone 99 Ultra", storage_gb: "128" }],
      new Set(),
      loadPrices(),
    );
    expect(result.devices).toHaveLength(1);
    expect(result.errors.some((e) => e.field === "model")).toBe(true);
    expect(result.errors.filter((e) => e.field !== "model")).toEqual([]);
  });
});

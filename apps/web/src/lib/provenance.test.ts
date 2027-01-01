// Testes do domínio de procedência + integração com o store:
// IMEI/Luhn, checklist do selo, validade/expiração, dual SIM, emissão
// bloqueada, revogação por restrição, DTO público sem PII e snapshot antigo.
import { describe, it, expect, beforeEach } from "vitest";
import {
  DEFAULT_TRUST_POLICY,
  canonicalJson,
  evaluateSealChecklist,
  gradeLabel,
  isValidImei,
  maskImeiDigits,
  normalizeImei,
  passportHash,
  validateImeiInput,
  warrantyText,
  type ProvenanceCheck,
  type SealChecklistInput,
} from "./provenance";
import {
  SealChecklistError,
  createLot,
  createOrg,
  findUserByEmail,
  getPublicPassport,
  getSealChecklistForDevice,
  importDevices,
  inviteUser,
  issueDevicePassport,
  receiveDevices,
  recordProvenanceCheck,
  resetStore,
  restoreStore,
  saveInspection,
  serializeStore,
  updateDeviceProvenanceDetails,
  acceptWarrantyTerms,
  type SessionUser,
} from "./store";

const IMEI = "490154203237518";
const IMEI2 = "356938035643809";
const NOW = new Date("2027-01-15T12:00:00.000Z");

function check(
  partial: Partial<ProvenanceCheck> & Pick<ProvenanceCheck, "source">,
): ProvenanceCheck {
  return {
    id: Math.random().toString(36).slice(2),
    imei: IMEI,
    status: "sem-restricao",
    checkedAt: NOW.toISOString(),
    checkedBy: "parceiro@exemplo.com.br",
    checkedByLabel: "Vistoria Parceira",
    ...partial,
  };
}

function completeInput(): SealChecklistInput {
  return {
    imeis: [IMEI],
    checks: [check({ source: "anatel" }), check({ source: "celular-seguro" })],
    inspection: {
      finalized: true,
      batteryHealthPct: 89,
      photos: ["a.jpg", "b.jpg", "c.jpg", "d.jpg"],
      imeiPhotoUrl: "imei.jpg",
      locks: { icloud: false, google: false, mdm: false },
      wiped: true,
    },
    invoiceNumber: "NF-123",
    warrantyAccepted: true,
    warrantyTermsVersion: "1.0.0-modelo",
  };
}

describe("IMEI: normalização, Luhn e máscara", () => {
  it("aceita IMEI válido e rejeita dígito verificador errado", () => {
    expect(isValidImei(IMEI)).toBe(true);
    expect(isValidImei("490154203237519")).toBe(false);
    expect(isValidImei("123")).toBe(false);
  });
  it("normaliza espaços/hífens e mascara para listagem", () => {
    expect(normalizeImei("490154 203237-518")).toBe(IMEI);
    expect(maskImeiDigits(IMEI)).toBe("490154••••••18");
  });
  it("validador público explica sem prometer consulta oficial", () => {
    const ok = validateImeiInput(IMEI);
    expect(ok.valid).toBe(true);
    expect(ok.message).toContain("NÃO diz se há restrição");
    expect(validateImeiInput("123").valid).toBe(false);
    expect(validateImeiInput("490154203237519").message).toContain("*#06#");
  });
});

describe("checklist do selo", () => {
  it("completo quando tudo está cumprido", () => {
    const result = evaluateSealChecklist(completeInput(), DEFAULT_TRUST_POLICY, NOW);
    expect(result.complete).toBe(true);
    expect(result.missing).toEqual([]);
  });

  it("padrão é não consultado: sem registros, as duas consultas faltam", () => {
    const input = completeInput();
    input.checks = [];
    const result = evaluateSealChecklist(input, DEFAULT_TRUST_POLICY, NOW);
    expect(result.complete).toBe(false);
    expect(result.missing.join(" ")).toContain("Não consultado");
    expect(result.missing).toHaveLength(2);
  });

  it("consulta expirada pede reconsulta; com restrição e inconclusivo bloqueiam", () => {
    const old = new Date(NOW.getTime() - 31 * 24 * 3600 * 1000).toISOString();
    const expired = completeInput();
    expired.checks = [
      check({ source: "anatel", checkedAt: old }),
      check({ source: "celular-seguro" }),
    ];
    expect(
      evaluateSealChecklist(expired, DEFAULT_TRUST_POLICY, NOW).missing.join(" "),
    ).toContain("reconsulte");

    const restricted = completeInput();
    restricted.checks = [
      check({ source: "anatel", status: "com-restricao" }),
      check({ source: "celular-seguro", status: "inconclusivo" }),
    ];
    const missing = evaluateSealChecklist(restricted, DEFAULT_TRUST_POLICY, NOW).missing.join(" ");
    expect(missing).toContain("Com restrição");
    expect(missing).toContain("Inconclusivo");
  });

  it("dual SIM exige as duas consultas para os dois IMEIs", () => {
    const input = completeInput();
    input.imeis = [IMEI, IMEI2];
    const result = evaluateSealChecklist(input, DEFAULT_TRUST_POLICY, NOW);
    expect(result.complete).toBe(false);
    expect(result.missing).toHaveLength(2);
    input.checks.push(
      check({ source: "anatel", imei: IMEI2 }),
      check({ source: "celular-seguro", imei: IMEI2 }),
    );
    expect(evaluateSealChecklist(input, DEFAULT_TRUST_POLICY, NOW).complete).toBe(true);
  });

  it("nota fiscal: número ou ausência declarada; sem nenhum dos dois falta", () => {
    const absent = completeInput();
    absent.invoiceNumber = undefined;
    absent.invoiceAbsentDeclared = true;
    expect(evaluateSealChecklist(absent, DEFAULT_TRUST_POLICY, NOW).complete).toBe(true);
    const none = completeInput();
    none.invoiceNumber = undefined;
    expect(evaluateSealChecklist(none, DEFAULT_TRUST_POLICY, NOW).complete).toBe(false);
  });

  it("consulta sintética não conta como real (só no demo explícito)", () => {
    const input = completeInput();
    input.checks = input.checks.map((c) => ({ ...c, synthetic: true }));
    expect(evaluateSealChecklist(input, DEFAULT_TRUST_POLICY, NOW).complete).toBe(false);
    expect(
      evaluateSealChecklist(input, DEFAULT_TRUST_POLICY, NOW, { allowSyntheticChecks: true })
        .complete,
    ).toBe(true);
  });

  it("bloqueio, bateria sem medir e foto do IMEI faltante aparecem legíveis", () => {
    const input = completeInput();
    input.inspection = {
      finalized: true,
      photos: ["a.jpg"],
      locks: { icloud: true, google: false, mdm: false },
      wiped: false,
    };
    const missing = evaluateSealChecklist(input, DEFAULT_TRUST_POLICY, NOW).missing.join(" ");
    expect(missing).toContain("Saúde da bateria");
    expect(missing).toContain("Fotos reais");
    expect(missing).toContain("*#06#");
    expect(missing).toContain("bloqueio");
    expect(missing).toContain("sanitização");
  });
});

describe("hash canônico, grade e garantia da config", () => {
  it("hash é estável independente da ordem das chaves", () => {
    expect(canonicalJson({ b: 1, a: { d: 2, c: 3 } })).toBe('{"a":{"c":3,"d":2},"b":1}');
    expect(passportHash({ a: 1, b: 2 })).toBe(passportHash({ b: 2, a: 1 }));
    expect(passportHash({ a: 1 })).toMatch(/^[0-9a-f]{64}$/);
  });
  it("rótulos de grade e garantia vêm da política", () => {
    expect(gradeLabel("G1")).toContain("Como Novo");
    expect(gradeLabel("G3")).toContain("Bom");
    const text = warrantyText({ ...DEFAULT_TRUST_POLICY, warrantyMonths: 12, regretDays: 7 });
    expect(text).toContain("12 meses de garantia técnica + 7 dias");
    expect(text).toContain("empresa vendedora parceira");
  });
});

// ---------------------------------------------------------------------------
// Integração com o store
// ---------------------------------------------------------------------------
function partnerUser(): SessionUser {
  return findUserByEmail("parceiro@exemplo.com.br")!;
}

function makeDevice(): { deviceId: string; lotId: string } {
  const org = createOrg("Empresa Teste", "company", "teste@exemplo.com.br");
  const user = inviteUser(org.id, "Teste", "teste@exemplo.com.br", "company")!;
  const lot = createLot(org.id, "Lote procedência", user);
  const { deviceIds } = importDevices(
    lot.id,
    [
      {
        imei: IMEI,
        brand: "Apple",
        model: "iPhone 13",
        storageGb: 128,
        mdmStatus: "unlocked",
        assetTag: "AT-SECRETO",
        costCenter: "CC-SECRETO",
      },
    ],
    user,
  );
  receiveDevices(lot.id, findUserByEmail("admin@desengaveta.dev")!, [
    { deviceId: deviceIds[0], imeiRead: IMEI },
  ]);
  return { deviceId: deviceIds[0], lotId: lot.id };
}

function finalizeInspection(deviceId: string) {
  saveInspection(
    deviceId,
    {
      gradesByArea: { screen: "G2", body: "G2", edges: "G2", cameras: "G2", battery: "G2", functions: "G2", accessories: "G2" },
      tests: { touch: true, wifi: true },
      photos: [
        "https://exemplo.com/1.jpg",
        "https://exemplo.com/2.jpg",
        "https://exemplo.com/3.jpg",
        "https://exemplo.com/4.jpg",
      ],
      imeiRead: IMEI,
      locks: { icloud: false, google: false, mdm: false },
      replacedParts: false,
      liquidDamage: false,
      wiped: true,
      batteryHealthPct: 91,
      batteryCycles: 300,
      imeiPhotoUrl: "https://exemplo.com/imei.jpg",
      originalParts: true,
      wipeMethod: "nist-800-88-purge",
      inspectorName: "Avaliadora Teste",
    },
    partnerUser(),
    true,
  );
}

describe("store: passaporte", () => {
  beforeEach(() => resetStore());

  it("seed traz passaporte de exemplo rotulado como demonstração", () => {
    const demo = getPublicPassport("EXEMPLO-DEMO");
    expect(demo).not.toBeNull();
    expect(demo!.synthetic).toBe(true);
    expect(demo!.checks.every((c) => c.synthetic)).toBe(true);
    expect(demo!.imeis).toHaveLength(2);
  });

  it("emissão bloqueada lista o que falta; completa emite e DTO não tem PII", () => {
    const { deviceId } = makeDevice();
    expect(() => issueDevicePassport(deviceId, partnerUser())).toThrow(SealChecklistError);
    try {
      issueDevicePassport(deviceId, partnerUser());
    } catch (e) {
      expect((e as SealChecklistError).missing.length).toBeGreaterThan(3);
    }

    finalizeInspection(deviceId);
    updateDeviceProvenanceDetails(deviceId, { invoiceAbsentDeclared: true }, partnerUser());
    recordProvenanceCheck(
      deviceId,
      { imei: IMEI, source: "anatel", status: "sem-restricao" },
      partnerUser(),
    );
    expect(getSealChecklistForDevice(deviceId).complete).toBe(false);
    recordProvenanceCheck(
      deviceId,
      { imei: IMEI, source: "celular-seguro", status: "sem-restricao" },
      partnerUser(),
    );
    // Sem aceite da garantia vigente, o selo não emite (API v1).
    expect(getSealChecklistForDevice(deviceId).complete).toBe(false);
    acceptWarrantyTerms(deviceId, {}, partnerUser());
    expect(getSealChecklistForDevice(deviceId).complete).toBe(true);

    const passport = issueDevicePassport(deviceId, partnerUser());
    expect(passport.code).toMatch(/^DG-/);
    expect(passport.hash).toMatch(/^[0-9a-f]{64}$/);

    const pub = getPublicPassport(passport.code)!;
    expect(pub.imeis).toEqual([IMEI]);
    expect(pub.batteryCycles).toBe(300);
    expect(pub.invoiceAbsentDeclared).toBe(true);
    const serialized = JSON.stringify(pub);
    expect(serialized).not.toContain("AT-SECRETO");
    expect(serialized).not.toContain("CC-SECRETO");
    expect(serialized).not.toContain("parceiro@exemplo.com.br");
    expect(pub.timeline.length).toBeGreaterThan(3);
  });

  it("consulta com restrição revoga o passaporte vigente", () => {
    const { deviceId } = makeDevice();
    finalizeInspection(deviceId);
    updateDeviceProvenanceDetails(deviceId, { invoiceNumber: "NF-9" }, partnerUser());
    for (const source of ["anatel", "celular-seguro"] as const) {
      recordProvenanceCheck(deviceId, { imei: IMEI, source, status: "sem-restricao" }, partnerUser());
    }
    acceptWarrantyTerms(deviceId, {}, partnerUser());
    const passport = issueDevicePassport(deviceId, partnerUser());
    const result = recordProvenanceCheck(
      deviceId,
      { imei: IMEI, source: "anatel", status: "com-restricao" },
      partnerUser(),
    );
    expect(result.passportRevoked).toBe(true);
    expect(getPublicPassport(passport.code)!.revokedAt).toBeTruthy();
  });

  it("rejeita consulta de IMEI de outro aparelho e data futura", () => {
    const { deviceId } = makeDevice();
    expect(() =>
      recordProvenanceCheck(
        deviceId,
        { imei: IMEI2, source: "anatel", status: "sem-restricao" },
        partnerUser(),
      ),
    ).toThrow(/não é o IMEI/);
    expect(() =>
      recordProvenanceCheck(
        deviceId,
        {
          imei: IMEI,
          source: "anatel",
          status: "sem-restricao",
          checkedAt: new Date(Date.now() + 24 * 3600 * 1000).toISOString(),
        },
        partnerUser(),
      ),
    ).toThrow(/futuro/);
  });

  it("snapshot antigo (sem campos de procedência) restaura e continua operando", () => {
    const snapshot = serializeStore();
    const old = JSON.parse(JSON.stringify(snapshot)) as typeof snapshot;
    for (const device of old.devices) {
      delete device.imei2;
      delete device.invoiceNumber;
      delete device.invoiceAbsentDeclared;
      delete device.provenanceChecks;
      delete device.repairs;
      delete device.passport;
    }
    restoreStore(old);
    const { deviceId } = makeDevice();
    expect(getSealChecklistForDevice(deviceId).complete).toBe(false);
    expect(getPublicPassport("EXEMPLO-DEMO")).toBeNull();
  });
});

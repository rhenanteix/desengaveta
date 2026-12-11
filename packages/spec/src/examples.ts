import {
  gradingCriteriaDocument,
  type Device,
  type GradingCriteria,
  type InspectionReport,
  type Lot,
  type Quote,
} from "./index";

/** Exemplos usados nos testes: um válido e um inválido por schema. */

export const validDevice: Device = {
  imei: "356938035643809",
  brand: "Apple",
  model: "iPhone 13",
  storageGb: 128,
  acquiredYear: 2022,
  mdmStatus: "unlocked",
  accessories: ["carregador"],
  declaredGrade: "G2",
};

export const invalidDevice = {
  imei: "123", // IMEI precisa de 15 dígitos
  brand: "Apple",
  model: "iPhone 13",
  storageGb: 999, // capacidade fora da lista permitida
};

export const validGradingCriteria: GradingCriteria = gradingCriteriaDocument();

export const invalidGradingCriteria = {
  version: "9.9.9", // versão desconhecida
  areas: [{ area: "teleport", label: "Teleporte", options: [{ value: "x", label: "X", grade: "G1" }] }],
};

export const validInspectionReport: InspectionReport = {
  id: "rep-001",
  deviceImei: "356938035643809",
  lotId: "lot-001",
  inspectorName: "Ana Técnica",
  inspectedAt: "2026-12-10T14:00:00.000Z",
  areas: [
    { area: "screen", option: "light_scratches", grade: "G2" },
    { area: "body", option: "perfect", grade: "G1" },
    { area: "battery", option: "good", grade: "G2" },
    { area: "locks", option: "unlocked", grade: "G1" },
    { area: "liquidDamage", option: "none", grade: "G1" },
  ],
  functionalTests: [
    { test: "wifi", passed: true },
    { test: "camera_traseira", passed: true },
  ],
  photos: [{ url: "https://example.invalid/fotos/frente.jpg", label: "Frente" }],
  grade: "G2",
  imeiMatchesDeclaration: true,
  locks: { icloud: false, google: false, mdm: false },
  replacedParts: false,
  liquidDamage: false,
  dataWiped: true,
  dataWipedAt: "2026-12-10T13:55:00.000Z",
  contentHash: "sha256:exemplo",
};

export const invalidInspectionReport = {
  id: "rep-002",
  deviceImei: "356938035643809",
  inspectorName: "Ana Técnica",
  inspectedAt: "2026-12-10T14:00:00.000Z",
  areas: [{ area: "screen", option: "perfect", grade: "G6" }], // grade inexistente
  grade: "G2",
  // dataWiped ausente (obrigatório)
};

export const validQuote: Quote = {
  min: 1500,
  expected: 1630,
  max: 1760,
  currency: "BRL",
  grade: "G2",
  breakdown: {
    resaleExpected: 2100,
    logistics: 35,
    expectedRepair: 0,
    warranty: 63,
    taxes: 126,
    margin: 252,
    offered: 1624,
  },
  assumptions: ["Tabela de preços de exemplo (não verificada)."],
  verified: false,
  configVersion: "0.1.0",
  priceTableVersion: "0.1.0",
};

export const invalidQuote = {
  min: -10, // valor negativo
  expected: 1630,
  max: 1760,
  currency: "USD", // só BRL é aceito
  grade: "G2",
  breakdown: {
    resaleExpected: 2100,
    logistics: 35,
    expectedRepair: 0,
    warranty: 63,
    taxes: 126,
    margin: 252,
    offered: 1624,
  },
  verified: false,
};

export const validLot: Lot = {
  id: "lot-001",
  orgId: "org-empresa-1",
  status: "DRAFT",
  devices: [validDevice],
  createdAt: "2026-12-10T10:00:00.000Z",
};

export const invalidLot = {
  id: "lot-002",
  orgId: "org-empresa-1",
  status: "VOANDO", // status inexistente
  devices: [invalidDevice],
};

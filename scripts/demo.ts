/**
 * Demo do fluxo B2B completo (Aferi Lotes) — `pnpm demo`.
 *
 * Percorre, em memória e sem banco: criar organizações → importar lote por
 * CSV de exemplo → pré-avaliar (motor) → aceitar pré-avaliação → agendar
 * coleta → receber (conferência de IMEI) → vistoriar → proposta final com
 * preço travado → aceitar → acerto → certificado (código + hash + QR) →
 * verificação pública. Imprime cada passo no console.
 *
 * Usa as APIs reais dos pacotes: @desengaveta/engine (quote,
 * diffDeclaredVsInspected, applyPriceLock), @desengaveta/workflow
 * (lotTransition, deviceTransition, appendEvent) e @desengaveta/integrations
 * (MockImeiChecker, ManualLogisticsProvider, ManualPaymentProvider,
 * ConsoleNotifier). O histórico de eventos é acumulado com appendEvent
 * (append-only, sem mutação).
 *
 * Valores de exemplo: a base de preços é data/prices.sample.json
 * ("source": "sample"); nada aqui é preço real de mercado.
 */
import { createHash } from "node:crypto";
import {
  applyPriceLock,
  diffDeclaredVsInspected,
  gradeFromAnswers,
  quote,
  type Grade,
  type QuoteResult,
} from "@desengaveta/engine";
import { loadSampleData } from "@desengaveta/engine/sample-data";
import {
  appendEvent,
  deviceTransition,
  lotTransition,
  type Actor,
  type DeviceState,
  type LotState,
  type WorkflowEvent,
} from "@desengaveta/workflow";
import {
  ConsoleNotifier,
  ManualLogisticsProvider,
  ManualPaymentProvider,
  MockImeiChecker,
} from "@desengaveta/integrations";

// ---------------------------------------------------------------------------
// Utilidades e atores
// ---------------------------------------------------------------------------

function step(n: number, title: string): void {
  console.log(`\n== ${n}. ${title} ==`);
}

function brl(value: number): string {
  return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
}

const LOT_ID = "demo-lote-001";
const COMPANY: Actor = { id: "demo-user-empresa", role: "company", orgId: "demo-org-empresa" };
const PLATFORM: Actor = { id: "demo-user-admin", role: "platform", orgId: "demo-org-plataforma" };
const PARTNER: Actor = { id: "demo-user-parceiro", role: "partner", orgId: "demo-org-parceiro" };

let events: readonly WorkflowEvent[] = [];

function lotTo(current: LotState, to: LotState, actor: Actor): LotState {
  const result = lotTransition(current, to, { entityType: "lot", entityId: LOT_ID, actor });
  events = appendEvent(events, result.event);
  console.log(`  evento: lote ${result.event.from} -> ${result.event.to} (por ${actor.role})`);
  return result.state;
}

function deviceTo(deviceId: string, current: DeviceState, to: DeviceState, actor: Actor): DeviceState {
  const result = deviceTransition(current, to, { entityType: "device", entityId: deviceId, actor });
  events = appendEvent(events, result.event);
  console.log(`  evento: ${deviceId} ${result.event.from} -> ${result.event.to} (por ${actor.role})`);
  return result.state;
}

// ---------------------------------------------------------------------------
// CSV de exemplo (mesmo formato da importação de lote)
// ---------------------------------------------------------------------------

const LOT_CSV = `imei,brand,model,storage_gb,acquired_year,declared_grade,accessories,mdm_status,asset_tag,cost_center
490154203237518,Apple,iPhone 13,128,2022,G2,carregador,unlocked,TI-001,TI
356938035643809,Apple,iPhone 12,64,2021,G3,,unlocked,TI-002,TI
860523045678901,Samsung,Galaxy S22,128,2022,G4,,locked,TI-003,TI`;

interface CsvDevice {
  imei: string;
  brand: string;
  model: string;
  storageGb: number;
  acquiredYear: number;
  declaredGrade: Grade;
  mdmStatus: string;
}

function parseCsv(csv: string): CsvDevice[] {
  const [header, ...lines] = csv.trim().split("\n");
  const cols = header.split(",");
  return lines.map((line) => {
    const values = line.split(",");
    const row = Object.fromEntries(cols.map((c, i) => [c, values[i] ?? ""])) as Record<string, string>;
    return {
      imei: row.imei,
      brand: row.brand,
      model: row.model,
      storageGb: Number(row.storage_gb),
      acquiredYear: Number(row.acquired_year),
      declaredGrade: row.declared_grade as Grade,
      mdmStatus: row.mdm_status,
    };
  });
}

// Respostas declaradas por aparelho (questionário de estado, Fase 0.5).
const DECLARED_ANSWERS: Record<string, Record<string, string | number | boolean>> = {
  "490154203237518": { screen: "good", body: "good", batteryHealth: 88, camera: "good", functional: "good", liquidDamage: false, replacedParts: false, locks: false },
  "356938035643809": { screen: "fair", body: "fair", batteryHealth: 76, camera: "good", functional: "good", liquidDamage: false, replacedParts: false, locks: false },
  "860523045678901": { screen: "poor", body: "poor", batteryHealth: 58, camera: "fair", functional: "good", liquidDamage: false, replacedParts: true, locks: true },
};

// Respostas constatadas na vistoria: aparelho 1 igual ao declarado, aparelho 2
// melhor, aparelho 3 pior — cobre os 3 casos do preço travado.
const INSPECTED_ANSWERS: Record<string, Record<string, string | number | boolean>> = {
  "490154203237518": { ...DECLARED_ANSWERS["490154203237518"] },
  "356938035643809": { screen: "good", body: "good", batteryHealth: 82, camera: "good", functional: "good", liquidDamage: false, replacedParts: false, locks: false },
  "860523045678901": { screen: "broken", body: "poor", batteryHealth: 55, camera: "fair", functional: "good", liquidDamage: false, replacedParts: true, locks: true },
};

// ---------------------------------------------------------------------------
// Fluxo
// ---------------------------------------------------------------------------

async function main(): Promise<void> {
  console.log("Desengaveta / Aferi Lotes — demonstração do fluxo B2B (em memória, sem banco).");
  console.log("Valores de exemplo (data/prices.sample.json, source: sample).");

  const imeiChecker = new MockImeiChecker();
  const logistics = new ManualLogisticsProvider();
  const payments = new ManualPaymentProvider();
  const notifier = new ConsoleNotifier();

  step(1, "Organizações");
  for (const org of ["Empresa Exemplo Ltda (company)", "Parceiro Técnico Exemplo (partner)", "Recondicionador Exemplo (buyer)", "Desengaveta (platform)"]) {
    console.log(`  org criada: ${org}`);
  }

  step(2, "Importação do lote (CSV de exemplo)");
  const devices = parseCsv(LOT_CSV);
  for (const d of devices) {
    const check = await imeiChecker.check(d.imei);
    console.log(`  ${d.brand} ${d.model} ${d.storageGb}GB — IMEI ${d.imei} (${check.valid ? `válido, ${check.status}` : "INVÁLIDO"}) — grade declarada ${d.declaredGrade} — MDM ${d.mdmStatus}`);
    if (d.mdmStatus === "locked") {
      console.log("    alerta: aparelho com gestão corporativa (MDM) — liberar antes da coleta.");
    }
    if (!check.valid) throw new Error(`IMEI inválido no CSV de exemplo: ${d.imei}`);
  }
  let lotStatus: LotState = "DRAFT";
  lotStatus = lotTo(lotStatus, "SUBMITTED", COMPANY);

  step(3, "Pré-avaliação (motor)");
  const { prices, config } = loadSampleData();
  const prequotes = new Map<string, QuoteResult>();
  let preTotal = 0;
  for (const d of devices) {
    const result = quote(
      { brand: d.brand, model: d.model, storageGb: d.storageGb, acquiredYear: d.acquiredYear, answers: DECLARED_ANSWERS[d.imei], declaredGrade: d.declaredGrade },
      prices,
      config,
    );
    prequotes.set(d.imei, result);
    preTotal += result.expected;
    console.log(`  ${d.model}: grade ${result.grade} — faixa ${brl(result.min)}–${brl(result.max)} (esperado ${brl(result.expected)})`);
    console.log(`    cascata: revenda ${brl(result.breakdown.resaleExpected)} − logística ${brl(result.breakdown.logistics)} − reparo ${brl(result.breakdown.expectedRepair)} − garantia ${brl(result.breakdown.warranty)} − impostos ${brl(result.breakdown.taxes)} − margem ${brl(result.breakdown.margin)} = oferta ${brl(result.breakdown.offered)}`);
  }
  console.log(`  total pré-avaliado (esperado): ${brl(preTotal)}`);
  lotStatus = lotTo(lotStatus, "PREQUOTED", PLATFORM);

  step(4, "Aceite da pré-avaliação");
  lotStatus = lotTo(lotStatus, "PREQUOTE_ACCEPTED", COMPANY);
  console.log("  Regra do preço travado: se o aparelho chegar como descrito, o preço não muda.");
  await notifier.send("empresa@exemplo.com", "Pré-avaliação aceita", "Sua pré-avaliação foi aceita. Agendaremos a coleta.");

  step(5, "Coleta e recebimento (manual, com rastreio)");
  const pickup = await logistics.schedulePickup({ lotId: LOT_ID, orgId: PLATFORM.orgId, address: "Endereço da empresa (exemplo)" });
  console.log(`  coleta agendada — pickup ${pickup.pickupId}.`);
  const seal = await logistics.registerSeal({ lotId: LOT_ID, sealCode: "DEMO-LACRE-001", volumeCount: 1 });
  console.log(`  lacre registrado — ${seal.sealCode}, ${seal.volumeCount} volume(s).`);
  lotStatus = lotTo(lotStatus, "COLLECTION_SCHEDULED", PLATFORM);
  lotStatus = lotTo(lotStatus, "RECEIVED", PLATFORM);
  const deviceStates = new Map<string, DeviceState>();
  for (const d of devices) {
    const check = await imeiChecker.check(d.imei);
    console.log(`  recebido: IMEI ${d.imei} conferido (${check.status}) — sem divergência.`);
    deviceStates.set(d.imei, deviceTo(d.imei, "PENDING", "RECEIVED", PLATFORM));
  }

  step(6, "Vistoria (parceiro técnico)");
  lotStatus = lotTo(lotStatus, "IN_INSPECTION", PARTNER);
  const finals = new Map<string, { locked: ReturnType<typeof applyPriceLock> }>();
  for (const d of devices) {
    let state = deviceTo(d.imei, deviceStates.get(d.imei) as DeviceState, "IN_INSPECTION", PARTNER);
    const inspectedAnswers = INSPECTED_ANSWERS[d.imei];
    const inspectedGrade = gradeFromAnswers(inspectedAnswers);
    const inspectedQuote = quote(
      { brand: d.brand, model: d.model, storageGb: d.storageGb, acquiredYear: d.acquiredYear, answers: inspectedAnswers },
      prices,
      config,
    );
    const declared = Object.fromEntries(Object.entries(DECLARED_ANSWERS[d.imei]).map(([k, v]) => [k, String(v)]));
    const inspected = Object.fromEntries(Object.entries(inspectedAnswers).map(([k, v]) => [k, String(v)]));
    const diff = diffDeclaredVsInspected(declared, inspected, config);
    const preAccepted = prequotes.get(d.imei)?.expected ?? 0;
    const locked = applyPriceLock(preAccepted, inspectedQuote, d.declaredGrade, inspectedGrade, config);
    finals.set(d.imei, { locked });
    console.log(`  ${d.model}: declarado ${d.declaredGrade} → constatado ${inspectedGrade} — ${locked.locked ? "PREÇO TRAVADO" : "preço ajustado"} — final ${brl(locked.finalPrice)}`);
    console.log(`    ${locked.reason}`);
    console.log(`    diferenças critério a critério: ${diff.perCriterion.filter((c) => c.deltaBrl > 0 || c.declaredGrade !== c.inspectedGrade).length} critério(s) divergente(s); desconto total ${brl(diff.totalDiscount)}.`);
    console.log("    laudo finalizado (imutável) + apagamento de dados confirmado.");
    state = deviceTo(d.imei, state, "INSPECTED", PARTNER);
    state = deviceTo(d.imei, state, locked.locked ? "PRICE_LOCKED" : "PRICE_ADJUSTED", PLATFORM);
    deviceStates.set(d.imei, state);
  }
  lotStatus = lotTo(lotStatus, "FINAL_PROPOSAL", PARTNER);

  step(7, "Proposta final e aceite");
  let finalTotal = 0;
  for (const d of devices) finalTotal += finals.get(d.imei)?.locked.finalPrice ?? 0;
  console.log(`  proposta final: estimado ${brl(preTotal)} → constatado ${brl(finalTotal)}.`);
  lotStatus = lotTo(lotStatus, "ACCEPTED", COMPANY);
  for (const d of devices) {
    deviceStates.set(d.imei, deviceTo(d.imei, deviceStates.get(d.imei) as DeviceState, "ACCEPTED", COMPANY));
  }
  console.log("  empresa aceitou a proposta (por aparelho e em bloco).");

  step(8, "Acerto");
  const platformFee = Math.round(finalTotal * config.platformCommissionRate);
  const netTotal = finalTotal - platformFee;
  console.log(`  acerto: final ${brl(finalTotal)} − comissão da plataforma (${(config.platformCommissionRate * 100).toFixed(0)}%: ${brl(platformFee)}) = líquido ${brl(netTotal)}.`);
  const payment = await payments.recordManualPayment({ lotId: LOT_ID, orgId: PLATFORM.orgId, amountBrl: netTotal, reference: "DEMO-PAG-001" });
  console.log(`  pagamento manual registrado pelo admin (referência ${payment.reference}, em ${payment.recordedAt}).`);
  lotStatus = lotTo(lotStatus, "SETTLED", PLATFORM);

  step(9, "Certificado e destinação");
  for (const d of devices) {
    const code = `DEMO-${d.imei.slice(-4)}`;
    const hash = createHash("sha256").update(`${d.imei}:${code}`).digest("hex").slice(0, 16);
    const qrUrl = `/verificar/${code}`;
    console.log(`  certificado ${code} — hash ${hash} — QR ${qrUrl} — destinação: revenda.`);
    console.log(`    verificação pública: GET /verificar/${code} → confirma autenticidade sem expor dados pessoais.`);
    let state = deviceTo(d.imei, deviceStates.get(d.imei) as DeviceState, "WIPED_CERTIFIED", PARTNER);
    state = deviceTo(d.imei, state, "DESTINED", PLATFORM);
    deviceStates.set(d.imei, state);
  }
  lotStatus = lotTo(lotStatus, "CLOSED", PLATFORM);

  step(10, "Resumo");
  console.log(`  lote ${lotStatus}; ${events.length} eventos registrados (append-only).`);
  console.log("  Demo concluída. Para rodar com banco de dados, use pnpm db:seed e a aplicação web.");
}

main().catch((error: unknown) => {
  console.error("Demo falhou:", error);
  process.exit(1);
});

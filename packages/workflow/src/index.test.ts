import { describe, expect, it } from "vitest";
import {
  DEVICE_STATES,
  DEVICE_TERMINAL_STATES,
  DEVICE_TRANSITIONS,
  ForbiddenRoleError,
  InvalidTransitionError,
  LOT_STATES,
  LOT_TERMINAL_STATES,
  LOT_TRANSITIONS,
  appendEvent,
  canDeviceTransition,
  canLotTransition,
  deviceTransition,
  lotTransition,
  transition,
  type Actor,
  type DeviceState,
  type LotState,
  type WorkflowEvent,
} from "./index";

const company: Actor = { id: "user-company-1", role: "company", orgId: "org-company-1" };
const platform: Actor = { id: "user-platform-1", role: "platform", orgId: "org-platform" };
const partner: Actor = { id: "user-partner-1", role: "partner", orgId: "org-partner-1" };
const buyer: Actor = { id: "user-buyer-1", role: "buyer", orgId: "org-buyer-1" };

function eventFor(entityType: "lot" | "device", entityId: string, actor: Actor): WorkflowEvent {
  return {
    id: "evt-test",
    entityType,
    entityId,
    actorId: actor.id,
    actorRole: actor.role,
    orgId: actor.orgId,
    from: "DRAFT",
    to: "SUBMITTED",
    at: "2026-12-10T10:00:00.000Z",
    payload: { note: "teste" },
  };
}

describe("lote", () => {
  it("todas as transições válidas funcionam com um papel permitido", () => {
    for (const rule of LOT_TRANSITIONS) {
      const actor = rule.roles[0] === "company" ? company : rule.roles[0] === "partner" ? partner : platform;
      const { state, event } = lotTransition(rule.from, rule.to, {
        entityType: "lot",
        entityId: "lot-1",
        actor,
        payload: { step: rule.label },
        at: "2026-12-10T10:00:00.000Z",
      });
      expect(state).toBe(rule.to);
      expect(event.from).toBe(rule.from);
      expect(event.to).toBe(rule.to);
      expect(event.actorId).toBe(actor.id);
      expect(event.actorRole).toBe(actor.role);
      expect(event.orgId).toBe(actor.orgId);
      expect(event.at).toBe("2026-12-10T10:00:00.000Z");
      expect(event.payload).toEqual({ step: rule.label });
      expect(typeof event.id).toBe("string");
    }
  });

  it("toda transição inválida lança InvalidTransitionError", () => {
    for (const from of LOT_STATES) {
      for (const to of LOT_STATES) {
        if (from === to) continue;
        const valid = LOT_TRANSITIONS.some((r) => r.from === from && r.to === to);
        if (valid) continue;
        expect(() => lotTransition(from, to, { entityType: "lot", entityId: "lot-1", actor: platform })).toThrow(
          InvalidTransitionError,
        );
        expect(canLotTransition(from, to)).toBe(false);
      }
    }
  });

  it("papel sem permissão lança ForbiddenRoleError", () => {
    // Só a empresa envia o lote; a plataforma não pode.
    expect(() => lotTransition("DRAFT", "SUBMITTED", { entityType: "lot", entityId: "lot-1", actor: platform })).toThrow(
      ForbiddenRoleError,
    );
    // Só a empresa aceita a proposta final; o comprador não pode.
    expect(() =>
      lotTransition("FINAL_PROPOSAL", "ACCEPTED", { entityType: "lot", entityId: "lot-1", actor: buyer }),
    ).toThrow(ForbiddenRoleError);
    expect(canLotTransition("DRAFT", "SUBMITTED", "platform")).toBe(false);
    expect(canLotTransition("DRAFT", "SUBMITTED", "company")).toBe(true);
  });

  it("recusa da pré-avaliação volta o lote a DRAFT (só a empresa)", () => {
    expect(canLotTransition("PREQUOTED", "DRAFT", "company")).toBe(true);
    expect(canLotTransition("PREQUOTED", "DRAFT", "platform")).toBe(false);
    const result = lotTransition("PREQUOTED", "DRAFT", {
      entityType: "lot",
      entityId: "lot-1",
      actor: company,
    });
    expect(result.state).toBe("DRAFT");
    expect(result.event.from).toBe("PREQUOTED");
  });

  it("fluxo feliz completo de lote gera histórico append-only", () => {
    const path: [LotState, LotState, Actor][] = [
      ["DRAFT", "SUBMITTED", company],
      ["SUBMITTED", "PREQUOTED", platform],
      ["PREQUOTED", "PREQUOTE_ACCEPTED", company],
      ["PREQUOTE_ACCEPTED", "COLLECTION_SCHEDULED", platform],
      ["COLLECTION_SCHEDULED", "RECEIVED", platform],
      ["RECEIVED", "IN_INSPECTION", partner],
      ["IN_INSPECTION", "FINAL_PROPOSAL", platform],
      ["FINAL_PROPOSAL", "ACCEPTED", company],
      ["ACCEPTED", "SETTLED", platform],
      ["SETTLED", "CLOSED", platform],
    ];
    let events: WorkflowEvent[] = [];
    let state: LotState = "DRAFT";
    for (const [from, to, actor] of path) {
      expect(state).toBe(from);
      const result = lotTransition(state, to, { entityType: "lot", entityId: "lot-1", actor });
      state = result.state;
      const before = events;
      events = appendEvent(events, result.event);
      expect(events).not.toBe(before); // novo array
      expect(before).toHaveLength(events.length - 1); // original intacto
    }
    expect(state).toBe("CLOSED");
    expect(events).toHaveLength(path.length);
    expect(events.map((e) => e.to)).toEqual(path.map(([, to]) => to));
  });

  it("estados terminais não têm transições de saída", () => {
    for (const terminal of LOT_TERMINAL_STATES) {
      for (const to of LOT_STATES) {
        expect(canLotTransition(terminal, to)).toBe(false);
      }
    }
  });
});

describe("aparelho", () => {
  it("todas as transições válidas funcionam com um papel permitido", () => {
    for (const rule of DEVICE_TRANSITIONS) {
      const actor =
        rule.roles[0] === "company" ? company : rule.roles[0] === "partner" ? partner : platform;
      const { state, event } = deviceTransition(rule.from, rule.to, {
        entityType: "device",
        entityId: "dev-1",
        actor,
        at: "2026-12-10T10:00:00.000Z",
      });
      expect(state).toBe(rule.to);
      expect(event.from).toBe(rule.from);
      expect(event.to).toBe(rule.to);
      expect(event.entityType).toBe("device");
    }
  });

  it("toda transição inválida lança InvalidTransitionError", () => {
    for (const from of DEVICE_STATES) {
      for (const to of DEVICE_STATES) {
        if (from === to) continue;
        const valid = DEVICE_TRANSITIONS.some((r) => r.from === from && r.to === to);
        if (valid) continue;
        expect(() =>
          deviceTransition(from, to, { entityType: "device", entityId: "dev-1", actor: partner }),
        ).toThrow(InvalidTransitionError);
        expect(canDeviceTransition(from, to)).toBe(false);
      }
    }
  });

  it("papel sem permissão lança ForbiddenRoleError", () => {
    // Só o parceiro finaliza o laudo.
    expect(() =>
      deviceTransition("IN_INSPECTION", "INSPECTED", { entityType: "device", entityId: "dev-1", actor: platform }),
    ).toThrow(ForbiddenRoleError);
    // Só a empresa aceita o preço.
    expect(() =>
      deviceTransition("PRICE_LOCKED", "ACCEPTED", { entityType: "device", entityId: "dev-1", actor: partner }),
    ).toThrow(ForbiddenRoleError);
  });

  it("fluxo feliz completo de aparelho", () => {
    const path: [DeviceState, DeviceState, Actor][] = [
      ["PENDING", "RECEIVED", platform],
      ["RECEIVED", "IN_INSPECTION", partner],
      ["IN_INSPECTION", "INSPECTED", partner],
      ["INSPECTED", "PRICE_LOCKED", platform],
      ["PRICE_LOCKED", "ACCEPTED", company],
      ["ACCEPTED", "WIPED_CERTIFIED", partner],
      ["WIPED_CERTIFIED", "DESTINED", platform],
    ];
    let state: DeviceState = "PENDING";
    for (const [from, to, actor] of path) {
      expect(state).toBe(from);
      state = deviceTransition(state, to, { entityType: "device", entityId: "dev-1", actor }).state;
    }
    expect(state).toBe("DESTINED");
  });

  it("caminho de devolução: preço ajustado -> devolução pedida", () => {
    let state: DeviceState = "INSPECTED";
    state = deviceTransition(state, "PRICE_ADJUSTED", { entityType: "device", entityId: "dev-1", actor: platform }).state;
    state = deviceTransition(state, "RETURN_REQUESTED", { entityType: "device", entityId: "dev-1", actor: company }).state;
    expect(state).toBe("RETURN_REQUESTED");
    expect(DEVICE_TERMINAL_STATES).toContain(state);
  });

  it("estados terminais não têm transições de saída", () => {
    for (const terminal of DEVICE_TERMINAL_STATES) {
      for (const to of DEVICE_STATES) {
        expect(canDeviceTransition(terminal, to)).toBe(false);
      }
    }
  });
});

describe("transition(state, to, actor, payload)", () => {
  it("resolve a máquina pelo par (from, to): lote e aparelho", () => {
    const lot = transition("DRAFT", "SUBMITTED", company, { motivo: "envio" });
    expect(lot.state).toBe("SUBMITTED");
    expect(lot.event.entityType).toBe("lot");
    expect(lot.event.actorId).toBe(company.id);
    expect(lot.event.payload).toEqual({ motivo: "envio" });

    const device = transition("PENDING", "RECEIVED", platform);
    expect(device.state).toBe("RECEIVED");
    expect(device.event.entityType).toBe("device");
  });

  it("aceita o formato de ator { actorId, actorRole, orgId }", () => {
    const result = transition("DRAFT", "SUBMITTED", {
      actorId: "user-company-9",
      actorRole: "company",
      orgId: "org-company-9",
    });
    expect(result.state).toBe("SUBMITTED");
    expect(result.event.actorId).toBe("user-company-9");
    expect(result.event.actorRole).toBe("company");
  });

  it("par ambíguo RECEIVED → IN_INSPECTION usa a regra de lote por padrão", () => {
    const result = transition("RECEIVED", "IN_INSPECTION", partner);
    expect(result.state).toBe("IN_INSPECTION");
    expect(result.event.entityType).toBe("lot");
    const asDevice = transition("RECEIVED", "IN_INSPECTION", partner, undefined, { entityType: "device" });
    expect(asDevice.event.entityType).toBe("device");
  });

  it("transição inexistente lança InvalidTransitionError e papel errado, ForbiddenRoleError", () => {
    expect(() => transition("DRAFT", "CLOSED", platform)).toThrow(InvalidTransitionError);
    expect(() => transition("DRAFT", "SUBMITTED", platform)).toThrow(ForbiddenRoleError);
    expect(() => transition("PENDING", "DESTINED", platform)).toThrow(InvalidTransitionError);
  });
});

describe("appendEvent", () => {
  it("nunca muta o histórico original", () => {
    const events: WorkflowEvent[] = [eventFor("lot", "lot-1", company)];
    const next = appendEvent(events, eventFor("lot", "lot-1", platform));
    expect(events).toHaveLength(1);
    expect(next).toHaveLength(2);
    expect(next[0]).toBe(events[0]);
  });
});

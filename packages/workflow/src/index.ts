/**
 * Máquinas de estados puras de lote e aparelho (Aferi Lotes).
 *
 * - Transições explícitas, com guardas e papéis permitidos.
 * - Todo evento guarda quem, quando, estado anterior, novo estado e payload.
 * - O histórico é append-only: `appendEvent` nunca muta o array original.
 * - Sem dependência de framework, banco ou HTTP.
 */

export const LOT_STATES = [
  "DRAFT",
  "SUBMITTED",
  "PREQUOTED",
  "PREQUOTE_ACCEPTED",
  "COLLECTION_SCHEDULED",
  "RECEIVED",
  "IN_INSPECTION",
  "FINAL_PROPOSAL",
  "ACCEPTED",
  "PARTIALLY_ACCEPTED",
  "REJECTED",
  "SETTLED",
  "CLOSED",
] as const;
export type LotState = (typeof LOT_STATES)[number];

export const DEVICE_STATES = [
  "PENDING",
  "RECEIVED",
  "IN_INSPECTION",
  "INSPECTED",
  "PRICE_LOCKED",
  "PRICE_ADJUSTED",
  "ACCEPTED",
  "RETURN_REQUESTED",
  "WIPED_CERTIFIED",
  "DESTINED",
] as const;
export type DeviceState = (typeof DEVICE_STATES)[number];

/** Papéis do RBAC. `platform` é o operador/admin da plataforma. */
export const ACTOR_ROLES = ["platform", "company", "partner", "buyer"] as const;
export type ActorRole = (typeof ACTOR_ROLES)[number];

export interface WorkflowEvent {
  id: string;
  entityType: "lot" | "device";
  entityId: string;
  actorId: string;
  actorRole: ActorRole;
  orgId: string;
  from: string;
  to: string;
  at: string;
  payload?: Record<string, unknown>;
}

export interface TransitionRule<State extends string> {
  from: State;
  to: State;
  roles: ActorRole[];
  label: string;
}

export class InvalidTransitionError extends Error {
  readonly code = "INVALID_TRANSITION" as const;
  constructor(message: string) {
    super(message);
    this.name = "InvalidTransitionError";
  }
}

export class ForbiddenRoleError extends Error {
  readonly code = "FORBIDDEN_ROLE" as const;
  constructor(message: string) {
    super(message);
    this.name = "ForbiddenRoleError";
  }
}

// ---------------------------------------------------------------------------
// Lote
// ---------------------------------------------------------------------------

export const LOT_TRANSITIONS: TransitionRule<LotState>[] = [
  { from: "DRAFT", to: "SUBMITTED", roles: ["company"], label: "Empresa envia o lote para pré-avaliação." },
  { from: "SUBMITTED", to: "PREQUOTED", roles: ["platform"], label: "Plataforma gera a pré-avaliação do lote." },
  { from: "PREQUOTED", to: "PREQUOTE_ACCEPTED", roles: ["company"], label: "Empresa aceita a pré-avaliação." },
  { from: "PREQUOTED", to: "DRAFT", roles: ["company"], label: "Empresa recusa a pré-avaliação; lote volta a rascunho para ajustes." },
  { from: "PREQUOTE_ACCEPTED", to: "COLLECTION_SCHEDULED", roles: ["platform"], label: "Plataforma agenda a coleta." },
  { from: "COLLECTION_SCHEDULED", to: "RECEIVED", roles: ["platform"], label: "Lote recebido e conferido (cadeia de custódia)." },
  { from: "RECEIVED", to: "IN_INSPECTION", roles: ["platform", "partner"], label: "Lote entra em vistoria." },
  { from: "IN_INSPECTION", to: "FINAL_PROPOSAL", roles: ["platform", "partner"], label: "Vistorias concluídas; proposta final gerada." },
  { from: "FINAL_PROPOSAL", to: "ACCEPTED", roles: ["company"], label: "Empresa aceita a proposta final." },
  { from: "FINAL_PROPOSAL", to: "PARTIALLY_ACCEPTED", roles: ["company"], label: "Empresa aceita parte da proposta final." },
  { from: "FINAL_PROPOSAL", to: "REJECTED", roles: ["company"], label: "Empresa recusa a proposta final." },
  { from: "ACCEPTED", to: "SETTLED", roles: ["platform"], label: "Acerto financeiro registrado." },
  { from: "PARTIALLY_ACCEPTED", to: "SETTLED", roles: ["platform"], label: "Acerto financeiro registrado (parcial)." },
  { from: "REJECTED", to: "CLOSED", roles: ["platform"], label: "Lote recusado encerrado (devoluções tratadas)." },
  { from: "SETTLED", to: "CLOSED", roles: ["platform"], label: "Lote encerrado após acerto e destinação." },
];

// ---------------------------------------------------------------------------
// Aparelho
// ---------------------------------------------------------------------------

export const DEVICE_TRANSITIONS: TransitionRule<DeviceState>[] = [
  { from: "PENDING", to: "RECEIVED", roles: ["platform"], label: "Aparelho recebido e IMEI conferido." },
  { from: "RECEIVED", to: "IN_INSPECTION", roles: ["platform", "partner"], label: "Aparelho entra em vistoria." },
  { from: "IN_INSPECTION", to: "INSPECTED", roles: ["partner"], label: "Laudo finalizado (imutável)." },
  { from: "INSPECTED", to: "PRICE_LOCKED", roles: ["platform"], label: "Preço travado no pré-aceito (igual ou melhor que o declarado)." },
  { from: "INSPECTED", to: "PRICE_ADJUSTED", roles: ["platform"], label: "Preço ajustado (pior que o declarado)." },
  { from: "PRICE_LOCKED", to: "ACCEPTED", roles: ["company"], label: "Empresa aceita o valor final do aparelho." },
  { from: "PRICE_ADJUSTED", to: "ACCEPTED", roles: ["company"], label: "Empresa aceita o valor final do aparelho." },
  { from: "PRICE_LOCKED", to: "RETURN_REQUESTED", roles: ["company"], label: "Empresa pede a devolução do aparelho." },
  { from: "PRICE_ADJUSTED", to: "RETURN_REQUESTED", roles: ["company"], label: "Empresa pede a devolução do aparelho." },
  { from: "ACCEPTED", to: "WIPED_CERTIFIED", roles: ["partner", "platform"], label: "Apagamento de dados certificado." },
  { from: "WIPED_CERTIFIED", to: "DESTINED", roles: ["platform"], label: "Destinação registrada (revenda, peças ou reciclagem)." },
];

// ---------------------------------------------------------------------------
// Núcleo genérico
// ---------------------------------------------------------------------------

export interface Actor {
  id: string;
  role: ActorRole;
  orgId: string;
}

/**
 * Formato de ator aceito nas transições. Além do formato canônico
 * (`{ id, role, orgId }`), aceita o formato `{ actorId, actorRole, orgId }`
 * usado pela camada de aplicação — os dois são normalizados para o canônico.
 */
export type ActorInput =
  | Actor
  | { actorId: string; actorRole: ActorRole; orgId: string };

export function normalizeActor(actor: ActorInput): Actor {
  if ("id" in actor) return { id: actor.id, role: actor.role, orgId: actor.orgId };
  return { id: actor.actorId, role: actor.actorRole, orgId: actor.orgId };
}

export interface TransitionInput {
  entityType: "lot" | "device";
  entityId: string;
  actor: ActorInput;
  payload?: Record<string, unknown>;
  /** Para testes/determinismo; padrão: instante corrente em ISO. */
  at?: string;
}

export interface TransitionResult<State extends string> {
  state: State;
  event: WorkflowEvent;
}

function findRule<State extends string>(
  rules: readonly TransitionRule<State>[],
  from: State,
  to: State,
): TransitionRule<State> | undefined {
  return rules.find((rule) => rule.from === from && rule.to === to);
}

/** Verdadeiro quando existe transição direta de `from` para `to`. */
export function canTransition<State extends string>(
  rules: readonly TransitionRule<State>[],
  from: State,
  to: State,
  role?: ActorRole,
): boolean {
  const rule = findRule(rules, from, to);
  if (!rule) return false;
  return role === undefined ? true : rule.roles.includes(role);
}

/**
 * Núcleo genérico: valida e aplica uma transição de um conjunto de regras,
 * devolvendo o novo estado e o evento gerado. Lança `InvalidTransitionError`
 * (transição inexistente) ou `ForbiddenRoleError` (papel sem permissão).
 * Não muta nada.
 */
export function transitionWithRules<State extends string>(
  rules: readonly TransitionRule<State>[],
  current: State,
  to: State,
  input: TransitionInput,
): TransitionResult<State> {
  const rule = findRule(rules, current, to);
  if (!rule) {
    throw new InvalidTransitionError(`Transição inválida: ${current} → ${to}.`);
  }
  const actor = normalizeActor(input.actor);
  if (!rule.roles.includes(actor.role)) {
    throw new ForbiddenRoleError(
      `Papel ${actor.role} não pode executar ${current} → ${to} (permitidos: ${rule.roles.join(", ")}).`,
    );
  }
  const event: WorkflowEvent = {
    id: crypto.randomUUID(),
    entityType: input.entityType,
    entityId: input.entityId,
    actorId: actor.id,
    actorRole: actor.role,
    orgId: actor.orgId,
    from: current,
    to,
    at: input.at ?? new Date().toISOString(),
    ...(input.payload ? { payload: input.payload } : {}),
  };
  return { state: to, event };
}

export interface TransitionOptions {
  entityType?: "lot" | "device";
  entityId?: string;
  /** Para testes/determinismo; padrão: instante corrente em ISO. */
  at?: string;
}

/**
 * Transição pelo estado (`transition(state, to, actor, payload)`): procura a
 * transição nos dois conjuntos de regras (lote e aparelho) e aplica a que
 * corresponde ao par `(from, to)`. Os estados das duas máquinas são disjuntos
 * exceto por `RECEIVED → IN_INSPECTION`, que existe nas duas com os mesmos
 * papéis permitidos — nesse caso, usa-se a regra de lote, salvo
 * `options.entityType` explícito. Lança `InvalidTransitionError` ou
 * `ForbiddenRoleError`, como `transitionWithRules`.
 */
export function transition(
  current: string,
  to: string,
  actor: ActorInput,
  payload?: Record<string, unknown>,
  options?: TransitionOptions,
): TransitionResult<string> {
  const lotRule = findRule(LOT_TRANSITIONS, current as LotState, to as LotState);
  const deviceRule = findRule(DEVICE_TRANSITIONS, current as DeviceState, to as DeviceState);
  const entityType = options?.entityType;
  const input: TransitionInput = {
    entityType: entityType ?? "lot",
    entityId: options?.entityId ?? "",
    actor,
    ...(payload ? { payload } : {}),
    ...(options?.at ? { at: options.at } : {}),
  };
  if (entityType === "device" && deviceRule) {
    return transitionWithRules(DEVICE_TRANSITIONS, current as DeviceState, to as DeviceState, {
      ...input,
      entityType: "device",
    });
  }
  if (entityType === "lot" && lotRule) {
    return transitionWithRules(LOT_TRANSITIONS, current as LotState, to as LotState, input);
  }
  if (lotRule && !deviceRule) {
    return transitionWithRules(LOT_TRANSITIONS, current as LotState, to as LotState, input);
  }
  if (deviceRule && !lotRule) {
    return transitionWithRules(DEVICE_TRANSITIONS, current as DeviceState, to as DeviceState, {
      ...input,
      entityType: "device",
    });
  }
  if (lotRule && deviceRule) {
    // Único par ambíguo (RECEIVED → IN_INSPECTION): papéis idênticos nas
    // duas máquinas; a regra de lote é aplicada.
    return transitionWithRules(LOT_TRANSITIONS, current as LotState, to as LotState, input);
  }
  throw new InvalidTransitionError(`Transição inválida: ${current} → ${to}.`);
}

/**
 * Anexa um evento ao histórico sem mutar o array original (append-only).
 * Retorna um novo array.
 */
export function appendEvent(events: readonly WorkflowEvent[], event: WorkflowEvent): WorkflowEvent[] {
  return [...events, event];
}

// ---------------------------------------------------------------------------
// Conveniências por entidade
// ---------------------------------------------------------------------------

export function lotTransition(current: LotState, to: LotState, input: TransitionInput): TransitionResult<LotState> {
  return transitionWithRules(LOT_TRANSITIONS, current, to, { ...input, entityType: "lot" });
}

export function deviceTransition(
  current: DeviceState,
  to: DeviceState,
  input: TransitionInput,
): TransitionResult<DeviceState> {
  return transitionWithRules(DEVICE_TRANSITIONS, current, to, { ...input, entityType: "device" });
}

export function canLotTransition(from: LotState, to: LotState, role?: ActorRole): boolean {
  return canTransition(LOT_TRANSITIONS, from, to, role);
}

export function canDeviceTransition(from: DeviceState, to: DeviceState, role?: ActorRole): boolean {
  return canTransition(DEVICE_TRANSITIONS, from, to, role);
}

/** Estados terminais (sem transições de saída). */
export const LOT_TERMINAL_STATES: readonly LotState[] = ["CLOSED"];
export const DEVICE_TERMINAL_STATES: readonly DeviceState[] = ["DESTINED", "RETURN_REQUESTED"];

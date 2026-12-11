# @desengaveta/workflow

Máquinas de estados puras de lote e aparelho (Aferi Lotes), com histórico de
eventos imutável (append-only). Sem framework, banco ou HTTP.

## Lote

```
DRAFT → SUBMITTED → PREQUOTED → PREQUOTE_ACCEPTED → COLLECTION_SCHEDULED
→ RECEIVED → IN_INSPECTION → FINAL_PROPOSAL → ACCEPTED | PARTIALLY_ACCEPTED | REJECTED
→ SETTLED → CLOSED   (REJECTED → CLOSED)
```

## Aparelho

```
PENDING → RECEIVED → IN_INSPECTION → INSPECTED → PRICE_LOCKED | PRICE_ADJUSTED
→ ACCEPTED | RETURN_REQUESTED → WIPED_CERTIFIED → DESTINED
```

## Uso

```ts
import { lotTransition, transition, appendEvent } from "@desengaveta/workflow";

const { state, event } = lotTransition("DRAFT", "SUBMITTED", {
  entityType: "lot",
  entityId: "lot-1",
  actor: { id: "user-1", role: "company", orgId: "org-1" },
});
const history = appendEvent([], event); // nunca muta o array original

// Forma curta, resolvida pelo par (from, to):
transition("DRAFT", "SUBMITTED", { id: "user-1", role: "company", orgId: "org-1" });
```

Transição inexistente lança `InvalidTransitionError`; papel sem permissão
lança `ForbiddenRoleError`. Cada evento guarda quem, quando, estado anterior,
novo estado e payload.

## Testes

```bash
pnpm --filter @desengaveta/workflow test
```

Cobrem todas as transições válidas e inválidas de lote e aparelho, papéis,
o fluxo feliz completo e a imutabilidade do histórico.

# Máquinas de estados — Desengaveta / Aferi

Implementação: `packages/workflow`. Cada transição é explícita, com guardas e
ações permitidas por papel, e gera um evento append-only (quem, quando,
estado anterior, novo estado, payload). Transições inválidas são rejeitadas
com erro — e cobertas por testes.

## Lote

```mermaid
stateDiagram-v2
    [*] --> DRAFT
    DRAFT --> SUBMITTED : empresa envia o lote
    SUBMITTED --> PREQUOTED : motor gera pré-avaliação
    PREQUOTED --> PREQUOTE_ACCEPTED : empresa aceita a pré-avaliação
    PREQUOTED --> DRAFT : empresa recusa a pré-avaliação
    PREQUOTE_ACCEPTED --> COLLECTION_SCHEDULED : admin agenda a coleta
    COLLECTION_SCHEDULED --> RECEIVED : admin confirma recebimento
    RECEIVED --> IN_INSPECTION : lote atribuído ao parceiro
    IN_INSPECTION --> FINAL_PROPOSAL : vistorias finalizadas
    FINAL_PROPOSAL --> ACCEPTED : empresa aceita tudo
    FINAL_PROPOSAL --> PARTIALLY_ACCEPTED : empresa aceita parte
    FINAL_PROPOSAL --> REJECTED : empresa recusa tudo
    ACCEPTED --> SETTLED : admin registra o acerto/pagamento
    PARTIALLY_ACCEPTED --> SETTLED : admin registra o acerto/pagamento
    REJECTED --> CLOSED : devoluções registradas
    SETTLED --> CLOSED : lote encerrado
```

| Estado | Quem pode avançar | Observação |
| --- | --- | --- |
| `DRAFT` | empresa | Lote em edição; importação CSV. |
| `SUBMITTED` | empresa | Enviado para pré-avaliação. |
| `PREQUOTED` | sistema | Faixa e cascata geradas por aparelho. |
| `PREQUOTE_ACCEPTED` | empresa | Aceite registrado como evento; preço pré-aceito é a referência do preço travado. |

> **Divergência conhecida (2026-12-11):** este documento prevê
> `PREQUOTED → DRAFT` (empresa recusa a pré-avaliação e o lote volta para
> edição), mas `packages/workflow` (v0.1) ainda não inclui essa regra. O
> integrador deve adicionar a regra ao workflow ou ajustar este documento —
> hoje, recusar a pré-avaliação só é possível recriando o lote.
| `COLLECTION_SCHEDULED` | admin | Coleta manual: número de lacre/volume registrado. |
| `RECEIVED` | admin | Recebimento por aparelho, com conferência de IMEI; divergências viram pendência. |
| `IN_INSPECTION` | parceiro | Lote (ou aparelhos) atribuído ao parceiro técnico. |
| `FINAL_PROPOSAL` | sistema/parceiro | Proposta final gerada a partir dos laudos. |
| `ACCEPTED` / `PARTIALLY_ACCEPTED` / `REJECTED` | empresa | Aceite por aparelho ou em bloco; recusa gera pedido de devolução. |
| `SETTLED` | admin | Pagamento manual registrado com referência e data. |
| `CLOSED` | sistema/admin | Encerrado após acerto ou devoluções. |

## Aparelho

```mermaid
stateDiagram-v2
    [*] --> PENDING
    PENDING --> RECEIVED : conferência de IMEI no recebimento
    RECEIVED --> IN_INSPECTION : vistoria iniciada
    IN_INSPECTION --> INSPECTED : laudo finalizado
    INSPECTED --> PRICE_LOCKED : igual ou melhor que o declarado
    INSPECTED --> PRICE_ADJUSTED : pior que o declarado (descontos itemizados)
    PRICE_LOCKED --> ACCEPTED : empresa aceita
    PRICE_ADJUSTED --> ACCEPTED : empresa aceita
    PRICE_LOCKED --> RETURN_REQUESTED : empresa recusa
    PRICE_ADJUSTED --> RETURN_REQUESTED : empresa recusa
    ACCEPTED --> WIPED_CERTIFIED : apagamento confirmado + certificado
    WIPED_CERTIFIED --> DESTINED : destinação registrada
    RETURN_REQUESTED --> DESTINED : devolução registrada
```

| Estado | Regra |
| --- | --- |
| `PENDING` | Aparelho declarado no lote, aguardando recebimento. |
| `RECEIVED` | IMEI conferido; divergência vira pendência de cadeia de custódia. |
| `IN_INSPECTION` | Checklist do parceiro em andamento; rascunho com salvamento automático. |
| `INSPECTED` | Laudo finalizado (imutável, JSON validado + PDF). |
| `PRICE_LOCKED` | Igual ou melhor que o declarado: preço **travado** no valor pré-aceito, nunca reduz. |
| `PRICE_ADJUSTED` | Pior que o declarado: descontos itemizados da configuração, nunca abaixo do piso, com motivo por desconto. |
| `ACCEPTED` | Empresa aceitou o valor final. |
| `RETURN_REQUESTED` | Empresa recusou; devolução com frete manual registrado. |
| `WIPED_CERTIFIED` | Apagamento de dados confirmado; certificado emitido (código, hash, QR). |
| `DESTINED` | Destinação registrada: revenda, peças ou reciclagem. |

## Regra do preço travado

Implementada em `packages/engine` (`diffDeclaredVsInspected`):

1. Compara declarado × constatado critério a critério.
2. Igual ou melhor → preço travado no valor pré-aceito.
3. Pior → aplica descontos itemizados definidos na configuração, nunca
   abaixo do piso, mostrando o motivo de cada desconto.

Cobertura de testes: igual, melhor, pior e piso.

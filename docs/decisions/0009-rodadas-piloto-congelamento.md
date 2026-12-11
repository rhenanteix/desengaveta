# ADR 0009 — Rodadas do piloto e congelamento de versões por lote

- **Status:** aceito
- **Data:** 2026-12-11 (Fase 3, Marco A)

## Contexto

O piloto precisa responder se a divergência (H1/H2) cai entre rodadas de
ajuste de questionário e precificação. Isso só é comparável se cada lote
declarar exatamente quais versões de spec/questionário, configuração de
pricing e tabela de preços foram usadas — e se essas versões não mudarem
no meio do caminho.

## Decisão

- Existe a entidade **rodada do piloto** (`pilot_rounds` no banco;
  `PilotRound` no store): nome, período, objetivo, hipótese, responsável,
  status e **descrição obrigatória da mudança**.
- Ao criar a rodada, o sistema **copia a configuração vigente** (spec,
  pricing-config completa e versão da tabela de preços) como snapshot.
  Nova rodada = novo snapshot; rodadas antigas nunca são editadas.
- O lote nasce com o snapshot provisório (da sua rodada, se vinculada).
  **No envio (submit), as versões são congeladas de forma imutável**
  no lote (`frozenVersions`); trocar de rodada depois do envio é recusado.
- Dados sintéticos são marcados (`is_synthetic=true`) na rodada e no lote
  e excluídos das métricas reais por padrão (filtragem completa no Marco B).

## Consequências

- Comparabilidade entre rodadas por construção, sem depender de memória
  ou de planilhas paralelas.
- O custo é disciplina operacional: ajustes viram rodadas novas, não
  edições silenciosas — exatamente o comportamento que o piloto mede.

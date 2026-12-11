# ADR 0007 — Estado em memória sobrevive à recompilação em dev (`globalThis`)

- **Data:** 2026-12-11
- **Status:** aceito

## Contexto

O web do MVP roda sem banco por padrão (fallback em memória quando não há
`DATABASE_URL`). O estado vivia em `Map`s no nível dos módulos
`apps/web/src/lib/store.ts` (lotes, usuários, leads), `auth.ts` (sessões e
tokens mágicos) e `rate-limit.ts` (baldes).

Em `next dev`, a primeira requisição a uma rota compila o handler dela e
reavalia os módulos compartilhados. Cada reavaliação criava `Map`s novos e
zerava o estado: a sessão criada pelo callback do link mágico sumia (a rota
seguinte respondia 401) e lotes criados na UI desapareciam. O sintoma
parecia "flaky" porque dependia da ordem em que as rotas eram compiladas.

## Decisão

O estado em memória vive em singletons guardados em `globalThis`
(`__desengavetaDb`, `__desengavetaSessions`, `__desengavetaMagicTokens`,
`__desengavetaRateLimit`). A reavaliação do módulo reutiliza o singleton em
vez de criar um novo. Os acessos passam sempre pelo singleton (sem cópia
local de `seeded`/`lotCounter`).

## Consequências

- Sessões e dados sobrevivem à compilação de novas rotas em dev; os testes
  e2e deixaram de falhar com 401 intermitente.
- O padrão é só para o fallback de dev/teste. Em produção, o caminho é
  Postgres via `packages/db`; o store em memória continua existindo como
  fallback, com o mesmo comportamento.
- Reiniciar o servidor continua apagando tudo (é memória, não disco) — o
  que é esperado e está documentado em `docs/STATUS.md`.

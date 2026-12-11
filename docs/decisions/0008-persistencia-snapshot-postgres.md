# ADR 0008 — Persistência do MVP: snapshot no Postgres + espelho de leads

Data: 2026-12-11. Status: aceito para o MVP da virada.

## Contexto

O web rodava com store em memória (`apps/web/src/lib/store.ts`): leads,
lotes e sessões sumiam ao reiniciar. O schema relacional completo já
existe em `packages/db`, mas migrar cada entidade do store síncrono para
queries assíncronas é uma refatoração grande, arriscada a poucos dias da
virada do ano.

## Decisão

Com `DATABASE_URL` presente, o estado completo do store e das sessões é
gravado como snapshot JSONB na tabela `app_state` (via Drizzle), com
autosave a cada 2 segundos quando algo muda e flush no encerramento.
Na subida, `src/instrumentation.ts` restaura o snapshot antes de atender.
Leads também são espelhados na tabela relacional `leads` (consultável e
exportável direto no banco). Sem `DATABASE_URL`, modo memória de dev/demo,
sinalizado no log e em `/api/health`.

## Consequências

- Nada se perde ao reiniciar/redeployar: leads, organizações, usuários,
  sessões, lotes, vistorias, propostas, certificados e eventos persistem.
- Limite: snapshot é last-write-wins e assume **uma instância** do app.
  Não escalar horizontalmente antes da migração relacional.
- Próximo passo (janeiro, antes do piloto): migrar entidade a entidade
  para as tabelas relacionais de `packages/db`, começando por leads e
  lotes, mantendo os testes de isolamento multi-tenant.

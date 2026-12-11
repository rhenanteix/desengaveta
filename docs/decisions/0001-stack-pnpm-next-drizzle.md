# ADR 0001 — Stack: pnpm workspaces + Next.js + Drizzle + Postgres

- **Status:** aceito
- **Data:** 2026-12-11

## Contexto

O Desengaveta é um monorepo com pacotes puros (spec, engine, workflow,
integrations) e, nas próximas fases, um app web e um pacote de banco de dados.
Precisamos de uma stack que seja simples de rodar localmente, barata de
operar e familiar para contribuidores brasileiros, sem infraestrutura pesada.

## Decisão

- **Node 20+ e pnpm 9 workspaces** para o monorepo.
- **TypeScript estrito** em todos os pacotes.
- **Next.js (App Router) + Tailwind** no app web.
- **Postgres + Drizzle ORM** para persistência.
- **Zod** para validação, **Vitest** para testes unitários, **Playwright** para e2e.
- **ESLint + Prettier** para qualidade de código.

## Consequências

- Positivas: um único `pnpm install` prepara o repo; pacotes puros não
  dependem de framework e podem ser testados sem banco ou rede; deploy pode
  ser serverless/containers simples.
- Negativas: contribuidores precisam de Node 20+ e pnpm (não npm); o
  `pnpm-workspace.yaml` precisa ser mantido quando novos pacotes surgirem.
- O app web (`apps/web`) e o pacote de banco (`packages/db`) já existem e
  seguem esta decisão.

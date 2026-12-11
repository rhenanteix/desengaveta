# @desengaveta/db

Schema Postgres (Drizzle ORM), migrations e seeds do Desengaveta / Aferi.

## O que há aqui

- `src/schema.ts` — todas as tabelas: organizações, usuários, memberships,
  lotes, aparelhos, declarações, vistorias, fotos, cotações, propostas,
  acertos, certificados, destinações, eventos (append-only), audit_log, leads
  e versões de configuração de precificação.
- `src/index.ts` — exporta o schema e os tipos inferidos pelo Drizzle.
- `src/migrate.ts` — aplica as migrations (`DATABASE_URL`).
- `src/seed.ts` — seed de demonstração idempotente (4 organizações, 4 usuários,
  1 lote com 3 aparelhos, 2 leads de exemplo, 1 certificado demo).
- `migrations/0001_init.sql` — schema inicial completo.

## Regras

- **Multi-tenant:** toda entidade de negócio tem `org_id`. O isolamento é
  aplicado na camada de acesso a dados e coberto por testes (ver
  `docs/architecture.md`).
- **Eventos append-only:** a tabela `events` nunca recebe UPDATE nem DELETE.
  Toda transição de lote/aparelho registra quem, quando, estado anterior,
  novo estado e payload.
- **Preço é configuração:** valores de preço vivem em `pricing_configs`
  (payload versionado) e em `data/pricing-config.sample.json`, nunca em código.
- **LGPD por desenho:** IMEI e fotos são dados pessoais — ver
  `docs/retention-lgpd.md` (requer revisão jurídica).

## Comandos (na raiz do repo)

```bash
pnpm db:up       # sobe Postgres + MinIO
pnpm db:migrate  # aplica as migrations
pnpm db:seed     # seed de demonstração (idempotente)
```

## Novas migrations

```bash
pnpm --filter @desengaveta/db generate
```

Edite `src/schema.ts` e gere a migration; não edite `0001_init.sql` depois de
aplicada em ambiente compartilhado.

# ADR 0003 — Desenvolvimento local: Postgres e MinIO em containers; memória nos testes

- **Status:** aceito
- **Data:** 2026-12-11

## Contexto

O app precisa de Postgres e de armazenamento compatível com S3 em produção,
mas os pacotes puros (spec, engine, workflow, integrations) devem rodar e ser
testados sem nenhum serviço externo.

## Decisão

- Desenvolvimento local usa **Postgres e MinIO via docker-compose**
  (`pnpm db:up`), com as mesmas interfaces que a produção usa.
- Em produção, Postgres gerenciado e armazenamento S3-compatível, sem
  Kubernetes: app serverless ou containers simples.
- Testes dos pacotes puros usam **implementações em memória**
  (`MemoryStorage`, `MockImeiChecker`, `ConsoleNotifier`) e nunca tocam rede
  ou banco.
- O `S3Storage` só instancia quando há endpoint e bucket configurados; sem
  eles, o código deve usar `MemoryStorage` e falhar com mensagem clara.

## Consequências

- Positivas: `pnpm test` roda em qualquer máquina sem docker; o ambiente de
  dev espelha produção nas fronteiras (SQL e S3), não na infraestrutura.
- O docker-compose (Postgres + MinIO) e as migrações já existem
  (`docker-compose.yml`, `packages/db/migrations/0001_init.sql`).
- Negativas: diferenças sutis entre MinIO local e o S3 gerenciado só
  aparecem em staging.

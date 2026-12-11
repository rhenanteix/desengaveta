# Desengaveta / Aferi

> **Summary (EN):** Desengaveta is a Brazilian open-source trade-in project for used phones: an open grading standard (Aferi Spec), a transparent quoting engine (Aferi Engine) and B2B lot intake (Aferi Lotes). Code is Apache-2.0; the specification documentation is CC BY 4.0.

O Desengaveta é um projeto open source brasileiro de trade-in e recompra de celulares usados. A tese é **neutralidade + dado**: um padrão aberto de grading/laudo, um motor de cotação transparente e a captação B2B de lotes (frotas de empresas) como primeiro canal de receita.

- **Desengaveta** — marca de consumidor ("tire o celular da gaveta").
- **Aferi** — nome de trabalho do padrão aberto e da área B2B (Aferi Spec, Aferi Engine, Aferi Lotes). Marcas configuradas em um único arquivo: [`data/brands.json`](data/brands.json).

> ⚠️ **Valores de exemplo:** os preços em `data/prices.sample.json` são fictícios, apenas para desenvolvimento e demonstração. A interface exibe o aviso "valores de exemplo" enquanto `PRICE_DATA_VERIFIED` não for `true`. Veja [docs/decisions/0002-preco-e-configuracao.md](docs/decisions/0002-preco-e-configuracao.md).

## Como rodar (5 minutos)

```bash
pnpm install
pnpm db:up        # Postgres + MinIO locais
pnpm db:migrate
pnpm db:seed
pnpm dev
```

## Scripts

| Script | O quê |
| --- | --- |
| `pnpm dev` | app web em desenvolvimento |
| `pnpm build` | build de todos os pacotes |
| `pnpm lint` / `pnpm typecheck` | qualidade estática |
| `pnpm test` | testes unitários (Vitest) |
| `pnpm test:e2e` | testes end-to-end (Playwright) |
| `pnpm demo` | demonstração do fluxo B2B |

## Estrutura

```
apps/web            Next.js: landing, simulador, portais
packages/spec       JSON Schemas versionados + tipos + validadores (CC BY 4.0)
packages/engine     motor de cotação e comparação declarado x constatado (puro)
packages/workflow   máquinas de estados de lote e aparelho (puro)
packages/integrations  interfaces + providers mock (IMEI, pagamento, logística, mensagens, storage)
packages/db         schema Drizzle, migrações, seeds
data/               prices.sample.json, pricing-config.sample.json, brands.json
docs/               decisions/ (ADRs), spec/, launch/, STATUS.md
```

## Status e roadmap

Veja [`docs/STATUS.md`](docs/STATUS.md).

- **Fase 0 — Vitrine (concluída localmente):** landing, simulador de cotação,
  formulários de leads, Aferi Spec v0.1, motor de cotação v0.1, material de
  lançamento.
- **Fase 2 — MVP B2B enxuto / Aferi Lotes (concluída localmente):**
  organizações e papéis, importação de lote por CSV, pré-avaliação, coleta e
  recebimento, vistoria com laudo, proposta final com preço travado, acerto,
  certificado de apagamento e destinação, calibração e métricas.
- **Fase 3 (próxima):** a definir a partir da validação da Fase 2 — ver
  [`docs/STATUS.md`](docs/STATUS.md).

## Como contribuir

Leia [`CONTRIBUTING.md`](CONTRIBUTING.md) e o guia de contribuição de dados
de preço em [`docs/price-data.md`](docs/price-data.md). Commits seguem
Conventional Commits, em branches por marco, com um PR por marco.

## Licenças

- Código: Apache-2.0 ([LICENSE](LICENSE)).
- Documentação da especificação: CC BY 4.0 (ver `packages/spec/README.md`).

> Aviso: temas jurídicos (LGPD, fiscal, certificações) neste repositório são modelos e **requerem revisão jurídica** — não constituem afirmação de conformidade.

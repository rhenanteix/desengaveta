# ADR 0008 — Versões de tabela de preços e flag verificada derivada

- **Status:** aceito
- **Data:** 2026-12-11 (Fase 3, Marco A)

## Contexto

Na Fase 0/2, a flag `PRICE_DATA_VERIFIED` era uma variável manual: bastava
ligá-la para a interface parar de dizer "valores de exemplo", mesmo com a
tabela sintética no ar. Para o piloto real precisamos de (a) versões de
tabela com ciclo de vida e revisão humana, (b) fonte/data/responsável por
coleta, e (c) uma definição de "verificado" que não dependa de alguém
lembrar de trocar uma variável.

## Decisão

- Tabela de preços passa a ter **versões** (`data/price-table-versions.json`
  + `data/price-tables/<versão>.json`; espelho em banco:
  `price_table_versions`/`price_entries`), com status
  `DRAFT → IN_REVIEW → PUBLISHED → ARCHIVED`.
- Publicar exige **revisor humano registrado**; publicar não troca a versão
  ativa automaticamente (ato separado, registrado).
- `PRICE_DATA_VERIFIED` vira **derivada**: verificada somente com a versão
  ativa `PUBLISHED` e revisada. A variável de ambiente permanece apenas como
  kill-switch (`false` força "exemplo"); `true` sozinha nunca verifica.
- Importação por CSV é validada (modelo no catálogo, duplicados, preços,
  monotonicidade, outliers, lacunas) e vira `DRAFT` — nada é publicado ou
  corrigido automaticamente. Coleta só manual/de fontes permitidas, sempre
  com fonte registrada (sem scraping sem revisão de termos).

## Consequências

- A amostra sintética continua exibida como exemplo, agora por derivação.
- O piloto pode trocar a tabela real sem tocar em código, com histórico.
- Persistência em `data/` funciona em dev/staging em container; em produção
  serverless o caminho definitivo é `price_entries` no Postgres (pendência
  registrada no STATUS) — a API e as validações não mudam.

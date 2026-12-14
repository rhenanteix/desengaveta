# STATUS — Desengaveta / Aferi

Atualizado: 2026-12-11 (prompt completo — **Marco A concluído** nesta branch:
reconciliação PR #4 × main + remoção do posicionamento de vitrine. Marcos
B–E aguardam confirmação do usuário.)

## Redesign do `/simulador` (2026-12-11, branch `feat/simulador-redesign`, sobre a `main` pós-PR #10)

Mesma lógica/wizard/APIs do Simulador & Indexador, apresentação alinhada ao
design da landing (UX Pilot violeta/lavanda: wrapper `.uxp`, `uxp-card`,
`uxp-btn`, `uxp-input`, tokens `uv`): breadcrumb Início › Simulador, H1
"Quanto vale seu aparelho parado?", checks e aviso de exemplo no padrão
landing. Passo de categorias no espírito Trocafone (cards com ícone em blob,
descrição e CTA "Quero avaliar"; inativas explicam "em breve" em vez de
botão morto), chips de aparelhos populares do catálogo (1 toque → aparelho),
**resumo sticky** com selo de grade ao vivo + estimativa ao vivo
(`calculateOpenValuation` no cliente sobre a base G1; `GET /api/simulate`
agora expõe `pricingConfig`, aditivo), condições em cards/radio por área com
chip de grade, slider de saúde de bateria (%) com toggle (faixas da Spec),
toggles de bloqueios iCloud/Google/MDM, resultado em cards landing com
termômetro em gradiente violeta (mediana + sua estimativa) e logos maiores.
E2E `tests/e2e/simulator.spec.ts` atualizado para o novo fluxo. Verificação:
lint + typechecks raiz/web limpos, **122 testes**, build OK (`/simulador`
25,9 kB), smoke prod porta 3101: página 200 com H1/aviso, GET com
`pricingConfig`, POST raio-X G1 com 6 empresas. **Correção (branch
`fix/simulador-header-landing`):** o `/simulador` passou a usar o mesmo
`LandingHeader` da home (logo-landing + nav central + botão Simular) em vez
do `AppHeader` forest/cream, que brigava com o fundo lavanda — vale para
todas as páginas com wrapper `.uxp` (home e simulador).

## Simulador & Indexador de preços (2026-12-11, branch `feat/simulador-indexador`)

Wizard em 4 passos em `/simulador` (categorias → aparelho+IMEI/TAC →
condições G1–G5 ao vivo → raio-X) com **zero checkout**: `lib/grading.ts`
(`calculateGrading` com T1–T4/C1–C4 e reasons; `calculateOpenValuation`
com breakdown centavo a centavo ancorado na mediana limpa) e
`lib/market/` (ML com blacklist+IQR+timeout/retry, Serper via
`SERPER_API_KEY`, fallback de canais homologados rotulado, cache 12h com
`isStale`). Resultado: card do Índice, termômetro min–média–max e grid de
empresas com favicon/link externo/ordenação. Banco: migration **0006**
(`market_price_snapshots`, `merchant_listing_cache`) aplicada/idempotente;
snapshot também no `app_state` (ADR 0012/0013). **Achado:** o search
público do ML responde 403 sem token neste ambiente — suportado
`ML_ACCESS_TOKEN`; sem token todas as degradações são sinalizadas na UI
(stats `null` → termômetro omitido, índice na base catalogada, empresas
do catálogo com "consulte na loja"). Verificação: lint/typechecks limpos,
**122 testes** (17 novos), build OK, smoke prod (wizard 200; POST com
grading G2/T2/C2, breakdown somando o estimado, IMEI/TAC válidos, 6
empresas do catálogo rotuladas).

## Operação B2B de 30 dias (2026-12-11, branch `feat/operacao-b2b-30d`)

Auditoria PASSO 1 aprovada com defaults (estados mapeados sem renomear enums,
`batch_certificates` própria, store+snapshot no piloto — ADR 0012). Os 4
módulos foram implementados sobre o esqueleto existente:

- **M1:** página pública `/spec` (critérios G1–G5 renderizados de
  `@desengaveta/spec`) e comparativo triplo na calculadora (`/api/simulate`
  devolve mercado × Índice Desengaveta × oferta imediata + fórmula aberta
  base×fator−deduções); CTA "Tenho um lote desses aparelhos" → `/empresa`.
- **M2:** ingestão CSV **e XLSX** (`exceljs`, mesmo `rowsToDevices`), aliases
  PT/EN de colunas (modelo/capacidade/observacao), Luhn já existente ligado,
  **match aproximado** de catálogo (tokens do modelo no texto livre, marca
  embutida), pré-cotação em faixa **[G3, G1]** sem grade declarada e auditoria
  de importação (`batch_imports`/store).
- **M3:** bancada com saúde da bateria % (limiares da Spec sobrepõem o grade
  da área), peças originais e método de sanitização (NIST 800-88 Purge/Clear);
  busca por IMEI na fila; **`/laudo/[hash]`** público (IMEI mascarado) e
  **`/certificado/[batchHash]`** NIST por lote (exige 100% vistoriado+wipe).
- **M4:** **`/b2b/lotes/[slug]`** público com resumo consolidado por
  modelo×grade, links de laudo, certificado e formulário de proposta fechada
  (reusa `Bid`); `settleLot` grava o **ledger de transações** que alimenta o
  Índice (mediana por modelo+grade; "em formação" até as primeiras vendas).
- **Banco:** migration **0005** 100% aditiva aplicada e idempotente no
  Postgres local (tabelas conferidas); schema Drizzle espelhado.
- **Verificação:** lint limpo · typechecks raiz/web/db limpos · **105 testes**
  (10 novos de `batch-ops.test.ts`) · build completo · `pnpm demo` CLOSED ·
  smoke prod: `/spec` e `/simulador` 200, laudo/certificado/book inválidos
  404, `/api/simulate` com comparativo conferindo (2600 × 0,8808 − 515,90 =
  oferta 1774,10). e2e segue bloqueado neste macOS (sem binário Playwright).

## Gate de entrada da Fase 3 (2026-12-11, antes de qualquer mudança nova)

Verde: `pnpm lint` limpo · `pnpm typecheck` (raiz) e web limpos · `pnpm test`
**67 testes** · `pnpm demo` fluxo completo (lote CLOSED, 31 eventos) · build web ok.

Problemas encontrados e **corrigidos antes** da Fase 3:

1. **`pnpm db:migrate` falhava** (`Can't find meta/_journal.json`) — a pasta
   `migrations/` tinha só o SQL 0001, sem o journal que o migrator do Drizzle
   exige. Criado `migrations/meta/_journal.json`. Verificado ao vivo com
   Docker (Postgres 16): migrate + seed idempotente (2 execuções) OK.
2. **`tsc` do pacote `@desengaveta/db` com 17 erros pré-existentes**
   (15 no `seed.ts` por `noUncheckedIndexedAccess`, 2 no `schema.ts` —
   tipo de `proposals.items` e autorreferência em `pilot_rounds`, este último
   já da Fase 3). Corrigidos com guardas/tipos; `tsc` do db agora limpo.
   (O typecheck da raiz já era verde — ele não incluía o pacote db.)
3. **e2e não executável neste ambiente:** o Playwright instalado (1.66)
   não tem binário para macOS 13/arm64 (`playwright install chromium` falha
   com "does not support chromium on mac13-arm64") e a 1ª tentativa ainda
   esbarrou num dev server já rodando na porta 3000 (timeout do `webServer`).
   Ambiental, não defeito de código identificado; o CI em Linux deve rodar
   `pnpm test:e2e`. Nenhum teste e2e foi alterado neste marco.

Confirmado como existente (não reescrito): máquinas de estados
(`packages/workflow`), eventos append-only, RBAC multi-tenant com testes de
isolamento, importação de lote por CSV, laudo/certificado em PDF, regra do
preço travado, painel básico de métricas e mocks de integração.

## Marco A do prompt completo (2026-12-11): reconciliação + sem vitrine

- **Divergência encontrada:** a PR #4 (`feat/landing-mvp-virada`, landing
  aprovada + contato/newsletter + persistência Postgres + deploy) tinha
  sido mergeada na branch antiga `fase-2-aferi-lotes`, **não na main**;
  a main recebeu a Fase 3 (Marco A anterior) com colisões em `store.ts`,
  `prices.ts`, `docs/deploy.md`, `docs/STATUS.md`, ADR 0008 e migration 0002.
- **Reconciliação (branch `marco-a-reconciliacao`, PR para a main):**
  merge preservando os dois lados — persistência snapshot da PR #4
  (`app_state`, leads espelhados, autosave) **e** Fase 3 (rodadas/preços
  versionados, backup/drill, health/ready). Snapshot ganhou `rounds`
  (retrocompatível). Condições de "preço verificado" acumuladas
  (env=true + versão publicada/revisada + proveniência aprovada).
  **Renumerado:** ADR da persistência 0008→**0010**; migrations da PR #4
  0002/0003→**0003/0004** (journal atualizado; runner da PR #4 mantido,
  com adoção de bancos já migrados pelo journal antigo).
- **Bug real achado no gate:** `initPersistence` derrubava o servidor (500
  em tudo) se o banco não tivesse `app_state`. Corrigido: degrada para
  memória, fecha o pool e sinaliza `postgres-error` no `/api/health`.
- **Posicionamento (ADR 0011):** fora "vitrine" de toda a superfície —
  landing é avaliação com padrão aberto + ofertas das empresas + contato/
  newsletter, **sem login/cadastro promovidos** (header/footer sem
  "Entrar"); metadata, Para empresas e textos menores reescritos;
  `LandingMotion` (landing antiga) removido. e2e da landing reescrito
  garantindo o posicionamento.
- **Verificação:** lint limpo · typecheck raiz/web/db limpos · **95 testes**
  · build completo · migrate+seed idempotentes em banco novo (0001–0004) e
  migrate por adoção no banco antigo · smoke de produção: `/api/health`
  `"persistence":"postgres"`, lead newsletter gravado no snapshot **e** na
  tabela `leads`, landing 200 com a frase-guia e zero termos de vitrine/
  login. **CI no GitHub verde** na PR #5 (lint/typecheck/test/build, 54s) —
  corrigida também a versão duplicada do pnpm no setup (o CI nem começava).
  e2e segue **não executável neste macOS** (Playwright sem binário p/
  mac13-arm64) — rodar no CI/Linux (workflow de e2e ainda não roda no CI).

## MVP da virada (PR #4, reconciliada)

A landing apresenta o produto até a virada; o sistema fica pronto para
receber dados reais em janeiro. Posicionamento: **não compramos,
precificamos e ajudamos** — intermediação neutra, B2B primeiro.

| Item | Estado |
| --- | --- |
| Landing redesenhada B2B-first (hero empresa, comparador referência × ofertas × confiabilidade com dados sintéticos rotulados, motion sutil com `prefers-reduced-motion`, mascote integrado) | ✅ Nesta branch |
| Landing v2 "cara de startup" (entrega 2): paleta calma mel/sálvia/creme, mascote interativo que conversa e inclina com o cursor, fluxo animado do lote em 6 passos com mascote caminhando, marquee, reveal ao rolar, produtos nomeados e explicados (Desengaveta, Aferi Lotes, Aferi Spec, comparador, laudo/certificado), tom informal para pessoas e formal para empresas | ✅ Nesta branch |
| Landing v3 "mais motion e cor" (entrega 3, pedido do Rhenan): paleta viva verde/mel/coral/violeta/azul, gradientes por seção, título arco-íris animado, chips flutuantes com parallax no hero, mascote que pula com faíscas no clique, ofertas entrando em sequência com avatar/barra por comprador, contadores animados da demo, marquee colorido, cards de produto cada um com sua cor e tilt no hover; tudo desligado com `prefers-reduced-motion`; screenshots `docs/images/landing-v3-*` | ✅ Nesta branch |
| Landing v4 "equilíbrio" (entrega 4, Rhenan achou a v3 exagerada): saturação reduzida, verde/mel principais e coral/violeta/azul só em acentos, título sem arco-íris (uma palavra em verde), cards de produto neutros com cor só no ícone/tag, marquee em tom único, comparador com cores suaves, 2 chips discretos sem parallax, mascote sem faíscas, botões sólidos sem brilho, tilt removido; motion que mostra o produto preservado (mascote interativo, fluxo animado, ofertas em sequência, reveal, contadores); `prefers-reduced-motion` mantido; screenshots `docs/images/landing-v4-*` | ✅ Nesta branch |
| Sem login/cadastro na landing: header/footer sem "Entrar"; CTAs apontam para contato. Portais internos continuam existindo, só não são promovidos | ✅ Nesta branch |
| Formulário de contato (pessoa/empresa/comprador/parceiro) + newsletter funcionais: novos kinds de lead `contact`/`newsletter` com consentimento LGPD registrado, honeypot, rate-limit, admin e exportação CSV; migration `0002` no schema do banco | ✅ Nesta branch |
| Caminho de preços reais: template CSV de coleta + `pnpm prices:import` com proveniência (fonte/data/coletor/revisão) e rejeição de registro incompleto | ✅ Nesta branch |
| Trava: aviso "valores de exemplo" só sai com `PRICE_DATA_VERIFIED=true` + base verificada + proveniência 100% aprovada | ✅ Nesta branch |
| Checklist de dados reais de janeiro (preços, leads, compradores, parceiros) | ✅ `docs/dados-reais-janeiro.md` |
| Landing v4 aprovada pelo Rhenan (2026-12-11) | ✅ | Equilíbrio cor/motion; seguir para banco/deploy autorizado |
| Deploy público com domínio/HTTPS | ⏳ Pronto para publicar; falta conta/domínio do Rhenan (docs/deploy.md) |
| Postgres persistente ligado ao web (entrega 5): snapshot do store+sessões em `app_state` via Drizzle + espelho relacional de leads, autosave 2s, restauração na subida; sem DATABASE_URL modo memória sinalizado | ✅ Provado com Postgres real + restart (lead, lote e sessão sobreviveram); ADR 0010 |
| E-mail transacional (link mágico via Resend REST) | ✅ Código pronto; falta conta/domínio verificado |
| Upload de fotos em S3 (hoje URLs) | ⏳ Próximo |
| Coleta real de preços, compradores e parceiros recrutados | ⏳ Janeiro (trabalho humano) |

---

## Resumo por fase

| Fase | Estado | Observação |
| --- | --- | --- |
| Fase 0 — Fundação (padrão aberto) | ✅ Concluída e verificada | Landing, simulador, leads, Aferi Spec v0.1, motor v0.1, material de lançamento. (Nome histórico "vitrine" removido no Marco A do prompt completo — ver ADR 0011.) |
| Fase 2 — MVP B2B (Aferi Lotes) | ✅ Concluída e verificada | Fluxo completo empresa → parceiro → proposta → acerto → certificado, com preço travado. |
| Fase 3 | ⏳ Pendente | A definir a partir da validação da Fase 2 (ver "Próximos passos"). |

## Detalhamento

| Item | Estado | Observação |
| --- | --- | --- |
| Monorepo (pnpm workspaces, TS estrito) | ✅ Feito | `apps/web`, `packages/{spec,engine,workflow,integrations,db}`, `data/`, `docs/`, `scripts/`, `tests/e2e/`. |
| docker-compose (Postgres 16 + MinIO) | ✅ Feito | `pnpm db:up`; bucket criado via `minio-setup`. |
| CI (GitHub Actions) | ✅ Feito | lint, typecheck, testes, build (Node 20, pnpm 9). |
| README / CONTRIBUTING / CODE_OF_CONDUCT / SECURITY | ✅ Feito | Templates de issue (bug, ideia, dados de preço) e de PR. |
| Identidade visual (madeira mel + verde-menta) | ✅ Feito | Tokens Tailwind; mascote com fallback SVG (arte final pendente — ver abaixo). |
| Landing + SEO + privacidade | ✅ Feito | Política de privacidade é modelo e requer revisão jurídica. |
| Formulários e leads (LGPD, honeypot, rate limit) | ✅ Feito | Admin lista/exporta CSV; exclusão a pedido do titular. |
| Simulador de cotação | ✅ Feito | Faixa + cascata; aviso "valores de exemplo" enquanto `PRICE_DATA_VERIFIED != true`. |
| Aferi Spec v0.1 (schemas + docs) | ✅ Feito | `packages/spec` + `docs/spec/`; mapeamento externo com TODO de revisão humana. |
| Motor de cotação v0.1 | ✅ Feito | Puro, determinístico; testes de bordas, monotonicidade e soma da cascata. |
| Material de lançamento | ✅ Feito | 9 posts + checklist em `docs/launch/`. |
| Organizações, papéis e RBAC multi-tenant | ✅ Feito | Isolamento por `org_id` coberto por testes (`apps/web/src/lib/store.test.ts`: empresa B não vê o lote da A, parceiro só após atribuição, comprador não vê rascunho). |
| Modelo de dados + eventos append-only | ✅ Feito | `packages/db` (Drizzle + migration 0001 + seed idempotente). |
| Máquinas de estados (lote e aparelho) | ✅ Feito | `packages/workflow`; diagramas em `docs/state-machines.md`. |
| Importação de lote (CSV) | ✅ Feito | Validação linha a linha (IMEI/Luhn, duplicidade, modelo). |
| Pré-avaliação, coleta, recebimento | ✅ Feito | Coleta e pagamento manuais, marcados pelo admin, com eventos. Pré-avaliação é gerada pela plataforma (cálculo do motor), mesmo quando a empresa dispara pela UI; admin é o operador da plataforma na máquina de estados (`actorOf` mapeia `admin` → `platform`). |
| Vistoria + laudo (PDF) | ✅ Feito | Laudo final imutável; fotos com remoção de EXIF. O laudo é validado contra o Aferi Spec: o formulário usa `functions` e o spec `functional`; locks/IMEI/peças/líquido são derivados dos booleanos do formulário com a regra do motor (ver `apps/web/src/lib/spec-validate.ts`). |
| Proposta final + preço travado | ✅ Feito | `diffDeclaredVsInspected`; testes igual/melhor/pior/piso. |
| Acerto, certificado (PDF + QR) e destinação | ✅ Feito | Verificação pública em `/verificar/[codigo]`; a página verifica sozinha ao abrir com o código na URL (QR do certificado). |
| Calibração e métricas | ✅ Feito | Painel admin + exportação CSV. |
| Integrações (interfaces + mocks) | ✅ Feito | IMEI, pagamento, logística, mensagens, storage; ver `docs/integrations.md`. |
| Testes e2e (Playwright) | ✅ Feito | Simulador, leads e fluxo B2B completo — 9 passaram, 1 pulado (chromium + Pixel 7). O fluxo B2B roda só em chromium: usa o store em memória compartilhado e o seed o reseta, então duas instâncias em paralelo se atrapalham. |
| Script de demonstração (`pnpm demo`) | ✅ Feito | Fluxo completo em memória, sem banco. |
| Validação com dependências instaladas | ✅ Feito | `pnpm install`, lint, typecheck (raiz + web), 67 testes de unidade, build do web, `pnpm demo` e e2e — tudo verde em 2026-12-11. |
| **Fase 3.1 Prontidão** | ✅ Feito (Marco A) | `.env.example` completo (APP_ENV, flags, kill-switch), `docs/deploy.md` staging/prod, `docs/security-checklist.md`, backup `pnpm ops:backup` + **restore-drill testado** (`APP_ENV=staging`, banco `*_drill`), `/api/health` + `/api/ready`, logs estruturados sem PII (`lib/log.ts` + testes), Sentry opcional via `SENTRY_DSN`, feature flags + `MAINTENANCE_MODE` (middleware 503), headers de segurança no `next.config.js`, retenção testada, `docs/pilot/lgpd-checklist.md` e guia de e-mail SPF/DKIM/DMARC. |
| **Fase 3.2 Preços verificados** | ✅ Feito (Marco A) | Registro `data/price-table-versions.json` (DRAFT→IN_REVIEW→PUBLISHED→ARCHIVED), importação CSV validada (`lib/price-versions.ts`: catálogo, duplicados, outliers, lacunas, monotonicidade), diff entre versões, **flag derivada** (publicada + revisada; env é só kill-switch), painel de cobertura no admin (aba Piloto) e `docs/pilot/price-data-guide.md`. Banco: `price_table_versions`/`price_entries` (migration 0002, aplicada). |
| **Fase 3.3 Rodadas** | ✅ Feito (Marco A) | Entidade `PilotRound` (store + tabela `pilot_rounds`): criar copia a config vigente e exige descrição da mudança; lotes guardam versões provisórias e **congelam no envio** (`frozenVersions`, imutável — troca de rodada pós-envio recusada, com testes). Changelog em `docs/pilot/rounds.md` e na aba Piloto do admin. Critérios do usuário: `data/pilot-criteria.json` (vazio de propósito). |
| Deploy em produção | ⏳ Pendente | Ver `docs/deploy.md`; depende das contas abaixo. |

## Verificação (2026-12-11, máquina local)

- Gate Fase 3: lint limpo; typecheck raiz/web limpos; **67 testes**; demo completa;
  build ok. Problema real achado e corrigido no gate: `db:migrate` sem
  `meta/_journal.json` (ver topo). e2e não executável neste macOS (Playwright
  sem binário p/ mac13-arm64) — ambiental, ver topo.
- **Integração com Postgres real (Docker):** `pnpm db:migrate` (0001+0002) e
  `pnpm db:seed` idempotente verificados ao vivo; `pnpm ops:restore-drill`
  verde (dump → banco `desengaveta_drill` → restaura → 4 organizações
  conferidas → descartado) e guarda sem staging rejeitando como esperado.
- Marco A (após as mudanças): lint limpo · typecheck raiz/web **e pacote db**
  limpos · `pnpm test` **83 testes, 7 arquivos** (spec 10, engine 21,
  workflow 17, integrations 16, web/store 7, web/price-versions 9, web/log 3) ·
  `pnpm --filter @desengaveta/web build` ok (rotas `/api/ready`,
  `/api/admin/pilot-rounds` e `/api/admin/price-versions` no manifesto) ·
  smoke em produção local: `/api/health` 200, `/api/ready` 200
  (store/prices ok), rotas admin do piloto retornam 401 sem sessão.
- `pnpm test:e2e` (chromium + mobile Pixel 7): **9 passaram, 1 pulado** (b2b mobile, intencional) — 3 rodadas seguidas verdes.
- `pnpm demo`: fluxo completo, lote CLOSED, 31 eventos append-only.
- **Não verificado ao vivo:** e2e (ambiente macOS 13, ver gate), e-mail real (Resend), upload S3/MinIO (fotos hoje são URLs), Lighthouse (meta ≥90), CI rodando no GitHub (workflow existe, falta o push). As rotas admin novas foram exercitadas via testes de unidade do store/libs + smoke de guards/build; o fluxo autenticado completo da aba Piloto não foi clicado em navegador neste ambiente.

## Correções feitas na integração (para o revisor)

- **Estado em memória e `next dev`:** compilar uma rota pela primeira vez reavaliava os módulos e zerava os `Map`s de sessões, store e rate limit — sessões sumiam (401) e lotes criados desapareciam. Estado agora vive em `globalThis` (`apps/web/src/lib/{store,auth,rate-limit}.ts`; ver ADR 0007).
- **Rate limit por rota:** antes era um único balde por IP para todas as rotas, então o fluxo B2B esgotava o orçamento do `/api/auth/request` (10/min) e o login passava a dar 429. Agora o balde é por rota + IP (`api-utils.ts`). Em dev, `/api/auth/request` não tem rate limit (o link volta na resposta; não há e-mail para proteger).
- **Laudo 422 na vistoria:** o spec exige as 11 áreas (`functional`, não `functions`) e o formulário só gradua 7; as outras 4 agora são derivadas dos booleanos.
- **Pré-avaliação 409:** a máquina só permite `platform` em SUBMITTED → PREQUOTED; a geração é registrada como plataforma.
- **Coleta 409:** o admin atua como plataforma na máquina de estados.
- **`pnpm test:e2e`:** o script da raiz não passava `--config` e o `webServer` rodava a partir de `tests/e2e` (onde não há `package.json`) — corrigidos.
- **Build × dev server:** rodar `next build` com o dev server no ar corrompe o cache do dev (`.next`) — reiniciar o dev depois do build.

## Pendências que dependem do usuário

| Pendência | Detalhe |
| --- | --- |
| Arte final do mascote | Substituir o fallback SVG por `public/brand/mascot.png` (arte final). |
| Tabela de preços reais | Coletar base legítima (fonte/data/responsável), importar como DRAFT e publicar com revisão (ver `docs/pilot/price-data-guide.md`). A flag passa a derivar sozinha — não basta `PRICE_DATA_VERIFIED=true`. |
| Critérios do piloto (H1–H6) | Preencher `data/pilot-criteria.json` **antes** de ver resultados (vazio de propósito; sem limiar inventado). |
| Ligar o web ao Postgres | O runtime ainda usa o store em memória (fallback dev/teste): zera ao reiniciar. Schema/migrations da Fase 3 prontos; a troca é pendência explícita **antes** do piloto com dados reais em produção. Idem: importação de preços persiste em `data/` (container) até usar `price_entries`. |
| Textos jurídicos revisados | Política de privacidade e termos: modelos que **requerem revisão jurídica** antes de publicar. |
| Domínio | Definir e apontar o domínio de produção. |
| Contas | E-mail (Resend), armazenamento S3, banco Postgres gerenciado, registro INPI (ver `docs/launch/checklist.md`). |

## Riscos

- **Preços de exemplo em produção:** mitigado na Fase 3.2 — a flag é derivada
  (versão ativa PUBLISHED + revisor humano; a variável é só kill-switch).
  Resta o risco operacional clássico: publicar tabela sem coleta legítima.
  Mitigação: fonte obrigatória, revisão registrada e diff entre versões.
- **Textos jurídicos não revisados:** não publicar a política de privacidade
  como definitiva sem revisão jurídica.
- **Dados pessoais:** IMEI e fotos são dados pessoais; a retenção e a
  exclusão dependem do job de limpeza e da revisão jurídica
  (`docs/retention-lgpd.md`).
- **Mapeamento de padrões externos:** a tabela em `docs/spec/mapping.md`
  precisa de revisão humana de licença e termos de reuso antes de qualquer
  reuso de texto alheio.
- **Store em memória no web:** o MVP roda sem banco (fallback quando não há
  `DATABASE_URL`); reiniciar o servidor apaga lotes e leads. Em produção, o
  caminho é Postgres via `packages/db` — a troca ainda não foi validada ao
  vivo (sem Docker nesta máquina).

## Próximos passos sugeridos (Fase 3)

1. ~~Rodar a validação completa local~~ — feito em 2026-12-11 (ver acima).
2. Validar o fluxo B2B com um lote real de demonstração e um parceiro técnico.
3. Substituir a base de preços de exemplo por dados reais verificados.
4. Revisão jurídica dos textos e definição de domínio e contas de produção.
5. Ligar o web ao Postgres real (`packages/db`) e validar `db:up` + migrate + seed com Docker.

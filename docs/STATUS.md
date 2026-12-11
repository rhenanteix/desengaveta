# STATUS — Desengaveta / Aferi

Atualizado: 2026-12-11 (Sprint MVP Virada, entregas 1, 2, 3, 4 e 5 — branch local
`feat/landing-mvp-virada`, sem push/PR/deploy).

## MVP da virada do ano (escopo decidido em 2026-12-11)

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
| Postgres persistente ligado ao web (entrega 5): snapshot do store+sessões em `app_state` via Drizzle + espelho relacional de leads, autosave 2s, restauração na subida; sem DATABASE_URL modo memória sinalizado | ✅ Provado com Postgres real + restart (lead, lote e sessão sobreviveram); ADR 0008 |
| E-mail transacional (link mágico via Resend REST) | ✅ Código pronto; falta conta/domínio verificado |
| Upload de fotos em S3 (hoje URLs) | ⏳ Próximo |
| Coleta real de preços, compradores e parceiros recrutados | ⏳ Janeiro (trabalho humano) |

---

## Resumo por fase

| Fase | Estado | Observação |
| --- | --- | --- |
| Fase 0 — Vitrine | ✅ Concluída e verificada | Landing, simulador, leads, Aferi Spec v0.1, motor v0.1, material de lançamento. |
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
| Deploy em produção | ⏳ Pendente | Ver `docs/deploy.md`; depende das contas abaixo. |

## Verificação (2026-12-11, máquina local)

- `pnpm lint` limpo; `pnpm typecheck` (raiz) e `pnpm --filter @desengaveta/web typecheck` limpos; `pnpm --filter @desengaveta/web build` ok.
- `pnpm test`: **67 testes, 5 arquivos** (spec 10, engine 21, workflow 17, integrations 16, web/store 3).
- `pnpm test:e2e` (chromium + mobile Pixel 7): **9 passaram, 1 pulado** (b2b mobile, intencional) — 3 rodadas seguidas verdes.
- `pnpm demo`: fluxo completo, lote CLOSED, 31 eventos append-only.
- **Não verificado ao vivo:** Postgres/Docker (`db:up`, migrate, seed — sem Docker nesta máquina), e-mail real (Resend), upload S3/MinIO (fotos hoje são URLs), Lighthouse (meta ≥90), CI rodando no GitHub (workflow existe, falta o push).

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
| Tabela de preços reais | Substituir `data/prices.sample.json` por base verificada e definir `PRICE_DATA_VERIFIED=true` (ver `docs/price-data.md`). |
| Textos jurídicos revisados | Política de privacidade e termos: modelos que **requerem revisão jurídica** antes de publicar. |
| Domínio | Definir e apontar o domínio de produção. |
| Contas | E-mail (Resend), armazenamento S3, banco Postgres gerenciado, registro INPI (ver `docs/launch/checklist.md`). |

## Riscos

- **Preços de exemplo em produção:** se `PRICE_DATA_VERIFIED` for ligado sem
  base real, o simulador passa a apresentar valores fictícios como reais.
  Mitigação: o aviso é o padrão e a troca exige PR com revisão.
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

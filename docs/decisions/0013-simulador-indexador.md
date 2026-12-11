# ADR 0013 — Simulador & Indexador de preços (wizard em etapas, zero checkout)

Data: 2026-12-11 · Status: aceito (branch `feat/simulador-indexador`, sobre a PR #7)

## Contexto

O simulador antigo era um formulário único com a cascata do engine. O produto precisa de transparência de preço **em etapas** (categoria → aparelho → condições → raio-X), média real de mercado e a lista de empresas que vendem o modelo — sem checkout, sem login.

## Decisões

1. **Wizard 4 passos em `/simulador`** (componente `Simulator` reescrito):
   categorias (só Smartphone ativa no catálogo; demais com estrutura e selo "em breve"), seleção Marca→Modelo→Capacidade→Cor + IMEI opcional, condições G1–G5 com grade ao vivo, e o raio-X final.
2. **Grading determinístico em `lib/grading.ts`** (puro, client+server):
   `calculateGrading` deriva G1–G5 da Spec (pior subcritério), `technicalScore`
   T1–T4 e `cosmeticScore` C1–C4 (pior da área mapeado à escala de 4) e
   `reasons[]`. Saúde de bateria (%) sobrepõe o qualitativo (limiares da Spec).
3. **Conta aberta ancorada no mercado**: `calculateOpenValuation` usa a
   **mediana limpa (IQR)** dos anúncios como âncora (fallback: base G1 da
   tabela vigente), aplica o fator do grade da configuração versionada e
   deduções pontuais itemizadas (bateria <80/<70, reparos por defeito,
   logística, garantia, impostos, margem), com piso da tabela. O breakdown
   soma exatamente o estimado — invariante coberta por teste.
4. **Market intelligence em `lib/market/`**:
   - ML Public Search (sem chave) com blacklist de ruído por título
     (sucata, trincado, capinha…), timeout 6s (AbortController), retry único;
     estatísticas via IQR (min/median/avg/max/sampleSize).
   - Serper Google Shopping com `SERPER_API_KEY` → empresas reais;
     sem chave, **vendedores do ML + canais homologados** com preço `null`
     e fonte sinalizada (nunca dado inventado).
   - **Cache 12h** por modelo+capacidade (`MARKET_CACHE_TTL_HOURS`):
     snapshot fresco dispensa provedores; falha total devolve o último
     snapshot com `isStale: true`; sem cache nem stats, empresas do
     catálogo com `stats: null` (termômetro omitido, índice na tabela).
   - Runtime no padrão ADR 0012 (store+snapshot `app_state`); espelho
     relacional na migration **0006** (`market_price_snapshots`,
     `merchant_listing_cache`).
5. **IMEI como insumo opcional**: Luhn + TAC (8 primeiros dígitos) com
   feedback em tempo real; inválido não bloqueia (orienta conferência).
6. **Zero checkout**: o Passo 3 mostra índice, termômetro e empresas com
   links externos ("Ver oferta na loja ↗"); CTAs são "Simular outro
   aparelho" e o fluxo B2B de lotes (`/empresa`).

## Achado operacional (2026-12-11)

O search público do Mercado Livre passou a responder **403** sem token
neste ambiente (testado com/sem UA de navegador). Mitigações entregues:
suporte a `ML_ACCESS_TOKEN` (Bearer) quando disponível, fallback Serper
e catálogo homologado rotulado. Com token ou Serper configurados, o
termômetro volta a ter estatísticas reais sem mudança de código.

## Consequências

- `/api/simulate` v2 mantém compatibilidade (aceita `answers` legado e
  devolve `quote`/`comparison`), adicionando `grading`, `valuation`,
  `market`, `imei` e, no GET, categorias/cores/opções da Spec/fatores.
- e2e do simulador segue dependente de Linux/CI (Playwright neste macOS).

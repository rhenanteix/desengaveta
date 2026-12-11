# Guia de coleta de preços verificados (Fase 3.2)

> Modelo operacional. Os valores da amostra (`data/prices.sample.json`,
> versão `v0.1.0-amostra`) são **sintéticos de demonstração** e nunca devem
> ser usados como preço real.

## Princípios

1. **Toda tabela tem fonte, data e responsável.** Entrada sem fonte/coletor
   não entra; versão sem revisor humano não publica.
2. **Coleta legítima apenas:** levantamento manual próprio (lojas parceiras,
   rede de contatos, observação de anúncios públicos um a um) ou fontes que
   permitam o uso. **Proibido scraping automatizado de marketplaces** sem
   revisão dos termos de uso da fonte. Registre a fonte exata de cada coleta.
3. **Sem dados pessoais** em arquivos de preço (nada de IMEI, e-mail, telefone).
4. Preço de referência é **revenda esperada por grade** (G1–G5) — a cascata do
   motor (logística, reparo, garantia, impostos, margem) é aplicada depois.

## Fluxo de uma versão (na interface admin → aba "Piloto (Fase 3)")

```
DRAFT ──> IN_REVIEW ──> PUBLISHED ──> ARCHIVED
(importar CSV)  (revisor)   (revisor registrado)  (substituída)
```

1. **Coletar** (planilha/modelo abaixo) e **importar** como `DRAFT` informando
   a versão e a fonte. Erros (duplicado, modelo fora do catálogo, preço ≤ 0)
   bloqueiam; avisos (outlier, lacuna, preço que sobe de G1→G5) ficam
   registrados para revisão — nada é corrigido automaticamente.
2. **Revisar:** outra pessoa confere outliers/lacunas contra a fonte e move
   para `IN_REVIEW`.
3. **Publicar:** exige o registro de quem revisou (`reviewedBy`). Publicar
   **não** troca a versão ativa automaticamente — a troca da ativa é um ato
   humano separado e registrado (commit/PR do registro + deploy), para não
   virar a chave por acidente.
4. **Flag derivada:** a interface só mostra "valores verificados" quando a
   versão ativa está `PUBLISHED` **e** revisada **e** o kill-switch
   `PRICE_DATA_VERIFIED=false` não está no ambiente. Qualquer outro caso
   mostra "valores de exemplo". As duas ações (publicar + remover o
   kill-switch) são intencionais e separadas.
5. **Arquivar** versões substituídas (histórico preservado para comparação
   entre rodadas — os lotes guardam a versão usada).

## Formato do CSV de importação

```csv
brand,model,storage_gb,G1,G2,G3,G4,G5,source,collected_at,collected_by,reviewed_by,notes
Apple,iPhone 13,128,2550,2250,1900,1500,980,"levantamento manual — lojas parceiras (ex.)",2026-12-01,coleta@exemplo.com,,
```

- `brand,model,storage_gb` devem existir no catálogo conhecido; modelo novo
  entra primeiro no catálogo (PR) e só depois ganha preço.
- `G1..G5`: revenda esperada em R$ por grade, monotônica decrescente.
- `source` (da versão, sempre) e, por linha quando aplicável, `source`,
  `collected_at`, `collected_by`, `reviewed_by`, `notes`.

## Cobertura

O painel admin mostra quantos aparelhos importados têm preço na versão ativa
e lista os modelos **sem preço** (alerta de cobertura). Lote com modelo sem
preço não é cotado naquele item (alerta na pré-avaliação) — nunca invente
um preço fallback silencioso.

## Onde os dados vivem

- Registro: `data/price-table-versions.json`; entradas importadas:
  `data/price-tables/<versão>.json` (dev/staging em container).
- Banco (caminho de produção): tabelas `price_table_versions` e
  `price_entries` (`packages/db`, migrations 0001+0002) — ligar o web ao
  Postgres é pendência registrada em `docs/STATUS.md`.
- Diferenças entre versões: função `diffPriceTables` (added/removed/changed
  com delta %) — usar na revisão antes de publicar.

## O que não fazer

- Não importar preço de marketplace via scraping automatizado sem revisar
  os termos da fonte; na dúvida, não use a fonte.
- Não publicar sem revisor; não remover o kill-switch sem a base publicada.
- Não colar dados pessoais nem capturas com rostos/IMEI no repositório.

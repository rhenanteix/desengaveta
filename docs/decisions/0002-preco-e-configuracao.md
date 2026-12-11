# ADR 0002 — Preço é configuração, nunca código

- **Status:** aceito
- **Data:** 2026-12-11

## Contexto

O motor de cotação precisa mudar de preço sem mudar de código: tabelas de
revenda por modelo/grade, fatores, custos, alíquotas e piso variam com o
mercado e com a operação. Preços embutidos no código seriam invisíveis,
difíceis de auditar e fáceis de esquecer numa revisão.

## Decisão

- Toda precificação vive em arquivos versionados: `data/prices.sample.json`
  (tabela de revenda esperada por modelo e grade) e
  `data/pricing-config.sample.json` (fatores, depreciação, custos, alíquotas,
  margem, piso, largura da faixa, comissão e retenção).
- O motor (`packages/engine`) recebe tabela e configuração como argumentos e
  valida ambas com Zod; modelo ausente na tabela lança `ModelWithoutPriceError`.
- As cotações carregam `configVersion`, `priceTableVersion` e `verified`
  (falso enquanto a base for de exemplo).
- Mudanças de preço são feitas editando os JSONs, com revisão em PR.

## Consequências

- Positivas: preços auditáveis no git; simulação, pré-avaliação e proposta
  final usam exatamente a mesma configuração; a interface pode exibir o aviso
  "valores de exemplo" enquanto `PRICE_DATA_VERIFIED` não for `true`.
- Negativas: a tabela de exemplo **não é preço real de mercado** — usar os
  valores de exemplo para comprar ou vender seria um erro; a substituição
  pela base real é pendência do usuário (ver `docs/STATUS.md`).
- Nada neste repositório usa marcas ou tabelas de terceiros como referência
  de preço.

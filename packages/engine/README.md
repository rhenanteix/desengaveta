# @desengaveta/engine — Aferi Engine v0.1.0

Motor puro de cotação de celulares usados. Sem framework, banco ou HTTP:
tudo é função pura sobre uma tabela de preços e uma configuração versionadas.

## Regras

- **Preço é configuração, nunca código.** Nenhum valor ou percentual vive
  aqui; tudo vem de `data/prices.sample.json` e
  `data/pricing-config.sample.json` (validados com Zod).
- **Grade derivada das respostas:** a pior área domina (G1 melhor … G5 pior).
- **Cascata:** `offered = resale − logística − reparo esperado − garantia − impostos − margem`, com piso mínimo (`floorBrl`).
- **Faixa:** `expected × (1 ± bandWidth)`.
- **Depreciação:** `(1 − depreciationPerYear) ^ idade` sobre o valor de revenda.
- **Preço travado** (`applyPriceLock`): constatado igual ou melhor que o
  declarado → preço travado no pré-aceito, nunca reduz; pior → ajuste
  itemizado, nunca abaixo do piso.
- **Modelo sem preço** lança `ModelWithoutPriceError` (`code: MODEL_WITHOUT_PRICE`).

> Os dados em `data/` são de **exemplo** (`source: "sample"`, `verified: false`).
> Não são preços reais de mercado.

## Uso

```ts
import { quote, applyPriceLock, loadSampleData } from "@desengaveta/engine";

const { prices, config } = loadSampleData();
const result = quote(
  { brand: "Apple", model: "iPhone 13", storageGb: 128, acquiredYear: 2022,
    answers: { screen: "light_scratches", battery: "good" } },
  prices,
  config,
);
// { min, expected, max, currency: "BRL", grade: "G2", breakdown: {...}, ... }
```

## Testes

```bash
pnpm --filter @desengaveta/engine test
```

Cobrem bordas, monotonicidade (estado pior nunca aumenta o preço), soma da
cascata, preço travado (igual, melhor, pior, piso) e modelo sem preço.

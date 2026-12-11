# Dados de preço — como contribuir e como substituir a base de exemplo

## Aviso

Os dados em `data/prices.sample.json` são **de exemplo** (`"source": "sample"`,
`"verified": false`). Os valores são fictícios e servem apenas para
desenvolvimento, testes e demonstração do motor de cotação. **Não são preços
reais de mercado e não devem ser usados como referência de compra ou venda.**
Enquanto `PRICE_DATA_VERIFIED` não for `"true"`, a interface exibe o aviso
"valores de exemplo".

O projeto **não inventa preços de mercado** e não promete preço, pagamento ou
prazo na vitrine além do que o produto realmente faz.

## Formato da base

`data/prices.sample.json`:

```json
{
  "version": "0.1.0",
  "source": "sample",
  "verified": false,
  "currency": "BRL",
  "models": [
    {
      "brand": "Marca do aparelho",
      "model": "Modelo",
      "storage_gb": 128,
      "resale_expected_brl": { "G1": 0, "G2": 0, "G3": 0, "G4": 0, "G5": 0 }
    }
  ]
}
```

- `resale_expected_brl` é o **valor esperado de revenda** por grade (G1 a G5),
  em reais. A cascata do motor (logística, reparo esperado, garantia,
  impostos, margem) é aplicada sobre ele — ver `data/pricing-config.sample.json`.
- A configuração de precificação (`pricing-config.sample.json`) é versionada
  separadamente: curva de depreciação, fatores por grade, custos, alíquotas,
  margem, piso de oferta e largura da faixa.

## Como contribuir com dados de preço

1. Abra uma issue com o template **"Contribuição de dados de preço"**.
2. Informe a fonte dos dados (levantamento próprio, anúncio público, base
   parceira) e a data da observação.
3. Anexe um CSV ou JSON no formato acima (modelo, capacidade, grade, faixa
   observada).
4. **Não inclua dados pessoais** (IMEI, e-mails, nomes) nem dados obtidos de
   forma ilícita.
5. Um mantenedor revisa, versiona e incorpora a contribuição; valores
   contribuídos passam a ser identificados pela fonte e pela data.

## Como substituir a base de exemplo pela base real

O caminho oficial é a coleta com proveniência — nunca editar JSON na mão:

1. Preencha o template `data/prices-collection.template.csv`: uma linha
   por modelo/capacidade/grade (G1 a G5), com `source` (de onde veio o
   preço), `collected_at` (AAAA-MM-DD), `collected_by` (quem coletou),
   `review_status` (`draft` → `in_review` → `approved`) e `reviewed_by`
   (quem revisou; obrigatório para aprovar).
2. Rode `pnpm prices:import coleta.csv`. O importador **rejeita** registro
   sem fonte/data/coletor, fonte `sample`, data futura, duplicidade,
   grade faltando e preço não monotônico. Se recusar, nenhum arquivo é
   gerado — corrija a coleta.
3. O resultado é `data/prices.json` (o web passa a usá-lo automaticamente)
   com `provenance` por registro. `verified: true` só nasce se **todos**
   os registros estiverem aprovados e revisados.
4. Revise `data/pricing-config.sample.json` (ou crie uma nova versão em
   `pricing_configs` no banco, marcando-a como ativa).
5. Defina `PRICE_DATA_VERIFIED=true` no ambiente. Atenção: a variável
   sozinha **não** tira o aviso de "valores de exemplo" — a interface
   exige também base `verified=true` com proveniência 100% aprovada.
6. Rode os testes do motor (`pnpm test`) e faça a troca em PR com
   revisão: base de preços é decisão de produto, não detalhe de deploy.

Checklist completo de prontidão: `docs/dados-reais-janeiro.md`.

## O que não fazer

- Não use marcas de terceiros como fonte ou referência no produto.
- Não apresente valores de exemplo como preços reais em nenhum canal.
- Não prometa ao cliente um preço de compra com base na simulação: o
  simulador mostra uma **faixa estimada**; o valor final depende da vistoria
  (ver a regra do preço travado em `docs/state-machines.md`).

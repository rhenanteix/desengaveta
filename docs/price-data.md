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

> **Fluxos reconciliados (PR #4 + Fase 3.2):** há dois caminhos de entrada,
> ambos com proveniência e revisão humana — (a) coleta por registro via
> `pnpm prices:import` (engine, gera `data/prices.json`) e (b) versões de
> tabela no admin (CSV → DRAFT → revisão → PUBLISHED). A verificação exige
> as condições acumuladas em `isPricesVerified` (env =true + versão ativa
> publicada/revisada + base verified/source real + proveniência aprovada
> quando existir). Detalhes: `docs/pilot/price-data-guide.md`, ADR 0008 e
> ADR 0010.

**Caminho A — coleta com proveniência por registro (engine):**

1. Preencha o template `data/prices-collection.template.csv`: uma linha
   por modelo/capacidade/grade (G1 a G5), com `source`, `collected_at`,
   `collected_by`, `review_status` (`draft` → `in_review` → `approved`) e
   `reviewed_by` (obrigatório para aprovar).
2. Rode `pnpm prices:import coleta.csv`. O importador **rejeita** registro
   sem fonte/data/coletor, fonte `sample`, data futura, duplicidade, grade
   faltando e preço não monotônico. Se recusar, nenhum arquivo é gerado.
3. O resultado é `data/prices.json` com `provenance` por registro;
   `verified: true` só nasce se **todos** estiverem aprovados e revisados.
   Registre essa coleta como versão no registro de versões (aba Piloto) e
   publique com revisor antes de ativar.

**Caminho B — versões de tabela no admin:** importar CSV como `DRAFT`,
revisar outliers/lacunas e publicar com revisor registrado (ver guia do
piloto). Publicar não ativa sozinho: a troca da versão ativa é ato humano
separado.

Em ambos: defina `PRICE_DATA_VERIFIED=true` só com a base publicada e
revisada; rode `pnpm test`; faça a troca em PR com revisão. Checklist de
prontidão: `docs/dados-reais-janeiro.md`.

## O que não fazer

- Não use marcas de terceiros como fonte ou referência no produto.
- Não apresente valores de exemplo como preços reais em nenhum canal.
- Não prometa ao cliente um preço de compra com base na simulação: o
  simulador mostra uma **faixa estimada**; o valor final depende da vistoria
  (ver a regra do preço travado em `docs/state-machines.md`).

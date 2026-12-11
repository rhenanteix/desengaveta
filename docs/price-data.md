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

> **Atualizado (Fase 3.2):** o fluxo vigente é o de versões — importar CSV
> como `DRAFT`, revisar e publicar com revisor registrado na aba
> "Piloto (Fase 3)" do admin, e só então ativar a versão. A flag é
> **derivada** (publicada + revisada); `PRICE_DATA_VERIFIED=true` sozinha
> nunca verifica nada. Detalhes: `docs/pilot/price-data-guide.md` e ADR 0008.

1. Substitua `data/prices.sample.json` por uma base verificada, com
   `"source"` indicando a origem real e `"verified": true`.
2. Revise `data/pricing-config.sample.json` (ou crie uma nova versão em
   `pricing_configs` no banco, marcando-a como ativa).
3. Publique a versão da tabela com revisor registrado e remova o
   kill-switch `PRICE_DATA_VERIFIED=false` do ambiente (a flag passa a derivar).
4. Rode os testes do motor (`pnpm test`) — a soma da cascata e a
   monotonicidade (estado pior nunca aumenta o preço) devem continuar passando.
5. Faça a troca em PR com revisão: a troca de base de preços é uma decisão de
   produto, não um detalhe de deploy.

## O que não fazer

- Não use marcas de terceiros como fonte ou referência no produto.
- Não apresente valores de exemplo como preços reais em nenhum canal.
- Não prometa ao cliente um preço de compra com base na simulação: o
  simulador mostra uma **faixa estimada**; o valor final depende da vistoria
  (ver a regra do preço travado em `docs/state-machines.md`).

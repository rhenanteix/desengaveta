# Prontidão para dados reais — checklist de janeiro

Objetivo: a landing apresenta o produto até a virada do ano; a partir de
janeiro o sistema precisa receber **dados reais** sem retrabalho. Este
checklist separa o que já está pronto no código do que depende de pessoas,
contas e revisão.

## 1. Preços reais ✅ caminho pronto, ⏳ coleta pendente

- [x] Template de coleta: `data/prices-collection.template.csv`
      (uma linha por modelo/capacidade/grade G1–G5).
- [x] Importador com validação: `pnpm prices:import coleta.csv`
      - rejeita registro sem `source`, `collected_at` ou `collected_by`;
      - rejeita fonte `sample`, data futura, duplicidade, grade faltando
        e preço não monotônico (estado pior valendo mais);
      - `review_status=approved` exige `reviewed_by`;
      - gera `data/prices.json` com `provenance` por registro.
- [x] Trava de verificação: a interface só tira o aviso de "valores de
      exemplo" com `PRICE_DATA_VERIFIED=true` **e** base `verified=true`
      **e** proveniência 100% aprovada/revisada. Ligar a variável sozinha
      não basta (ver `apps/web/src/lib/prices.ts`).
- [ ] Coletar 15–25 modelos prováveis em frota, com fonte e data por
      registro (loja parceira, levantamento próprio, base parceira).
      Sem scraping de marketplace sem revisão de termos.
- [ ] Revisão por segunda pessoa (`reviewed_by`) e troca da base em PR
      com revisão — decisão de produto, não detalhe de deploy.
- [ ] Revisar `pricing-config` (custos, margem, piso) com números reais
      de vistoria/logística do piloto.

## 2. Leads ✅ formulário pronto, ⏳ persistência em produção

- [x] Formulários B2B e lista de espera com consentimento LGPD
      registrado, honeypot e rate limit; admin lista e exporta CSV.
- [ ] Banco Postgres persistente em produção (hoje o web roda com store
      em memória fora do `packages/db` — reiniciar apaga leads/lotes).
- [ ] E-mail transacional real (confirmação do lead, link mágico) com
      domínio verificado (SPF/DKIM/DMARC).
- [ ] Rotina de resposta ao lead B2B em até 1 dia útil e CRM simples
      (planilha/quadro) com status e próximo passo.

## 3. Compradores ⏳ recrutamento é humano

- [x] Portal do comprador básico e lances por lote na plataforma.
- [x] Landing mostra o formato da disputa (referência × ofertas ×
      confiabilidade) com dados sintéticos rotulados.
- [ ] Recrutar 3 compradores (recondicionadores pequenos/médios) que
      aceitem cotar lote graduado pelo padrão aberto.
- [ ] Combinar por escrito: validade da oferta, prazo de pagamento,
      política de preço travado e comissão.
- [ ] Medir confiabilidade desde o primeiro lote: % de preço mantido
      após vistoria, prazo real de pagamento, disputas.

## 4. Parceiros técnicos ⏳ recrutamento é humano

- [x] Portal do parceiro com fila de vistoria, checklist do padrão,
      laudo imutável em PDF e certificado com verificação pública.
- [ ] Recrutar 2 assistências/parceiros e combinar preço por vistoria.
- [ ] Upload de fotos em armazenamento S3-compatível (hoje fotos são
      URLs; EXIF já é removido no fluxo).
- [ ] Treinar parceiro no checklist e montar conjunto de referência
      (aparelhos fotografados/graduados por consenso).

## 5. Operação e jurídico ⏳ antes do primeiro lote real

- [ ] Deploy público com domínio e HTTPS (staging primeiro).
- [ ] Revisão jurídica: privacidade, termo de piloto, certificado de
      apagamento/destinação, divulgação de ofertas entre compradores.
- [ ] Revisão fiscal/contábil do fluxo de pagamento e da comissão:
      quem paga quem, quem emite nota.
- [ ] INPI, domínio e @desengaveta confirmados.
- [ ] Backup do banco e teste de restauração.

## Ordem sugerida em janeiro

1. Deploy staging + Postgres + e-mail (destrava lead real sem perda).
2. Coleta e revisão de preços dos modelos de frota.
3. Recrutar compradores e parceiros com a landing/demo.
4. Fechar 1 piloto concierge de 30–100 aparelhos e medir tudo.

# ADR 0012 — Operação B2B de 30 dias sobre a fundação existente

Data: 2026-12-11 · Status: aceito (branch `feat/operacao-b2b-30d`, sobre a PR #5)

## Contexto

A auditoria (PASSO 1) mostrou que os 4 módulos pedidos já tinham esqueleto
funcional: spec G1–G5 e motor de cotação em pacotes, ciclo de lote completo na
store, CSV com Luhn, fila de vistoria, certificados por dispositivo, bids de
comprador e verificação pública. Faltavam: página pública da Spec, comparativo
de preços, XLSX, match aproximado de catálogo, laudo/certificado públicos por
hash de lote, book compartilhável por slug e o ledger que recalibra o índice.

## Decisões

1. **Estados operacionais mapeados, nunca renomeados.** `LOT_OPS_STATUS` projeta
   os estados internos (`DRAFT`, `RECEIVED`, `FINAL_PROPOSAL`, `SETTLED`…) para
   `PENDING_INSPECTION | IN_INSPECTION | INSPECTED | SOLD`. Renomear enums
   PG/tipos quebraria eventos, snapshots e o workflow sem ganho.
2. **Certificado NIST por lote em tabela própria** (`batch_certificates`,
   migration 0005), sem afrouxar `certificates.device_id NOT NULL` (por
   dispositivo, usado por `/verificar`). Emissão exige 100% dos aparelhos com
   laudo finalizado + wipe confirmado; idempotente por lote.
3. **Store + snapshot `app_state` continuam sendo o runtime do piloto**;
   as tabelas relacionais novas são o espelho/destino (padrão do ADR 0010).
   Campos novos no snapshot são opcionais com defaults retrocompatíveis
   (mesmo padrão de `rounds`).
4. **Migration 0005 100% aditiva** (`IF NOT EXISTS` em tudo): `lots.slug/
   batch_hash`, `devices.imei_valid/observation`, colunas de bancada em
   `inspections`, e as tabelas `batch_certificates`, `batch_imports`,
   `transaction_history`. Nada de `0001`–`0004` é tocado.
5. **Índice Desengaveta = mediana do ledger.** `settleLot` grava uma
   `TransactionRecord` por aparelho aceito (preço unitário × grade × modelo);
   o índice é a mediana desse histórico. Sem histórico, a UI rotula
   honestamente como "em formação" e mostra a referência da tabela.
6. **Faixa de pré-cotação G3–G1** quando o aparelho não declara grade: piso =
   cotação como G3, teto = cotação como G1 (nunca presumir o grade do cliente).
7. **Saúde da bateria (%) medida na bancada sobrepõe o grade qualitativo** da
   área, com os limiares da Spec (≥90 G1 … <50 G5).

## Consequências

- Rotas públicas novas sem login: `/spec`, `/laudo/[hash]` (IMEI mascarado),
  `/certificado/[batchHash]` (IMEIs sanitizados listados) e
  `/b2b/lotes/[slug]` (book; proposta exige comprador logado).
- XLSX via `exceljs` (dep nova só no web) convergindo para a mesma validação
  do CSV (`rowsToDevices`): Luhn, duplicidade, aliases PT/EN de cabeçalho e
  match aproximado de catálogo (tokens do modelo no texto livre).
- Fotos da vistoria seguem por URL já sem EXIF (responsabilidade do parceiro);
  storage binário real fica para depois do piloto.
- e2e continua pendente de ambiente Linux/CI (Playwright sem binário p/
  mac13-arm64); a suíte unitária cobre as regras (10 testes novos, 105 total).

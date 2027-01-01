# Procedência verificável (confiança radical)

Frente implementada em 2027-01-01 sobre o projeto existente. A Desengaveta
continua **intermediário neutro**: não vende nem tem estoque. O selo e o
passaporte são emitidos pela **avaliação Desengaveta**; a garantia é
**exigência do selo para a empresa vendedora parceira**, não promessa de
venda própria.

## Como funciona

1. **Consulta oficial é manual — não existe API pública.** O Celular Legal
   (Anatel) tem captcha e o Celular Seguro/BNCR (MJSP) exige login gov.br.
   O sistema nunca consulta sozinho nem inventa resultado: o parceiro/admin
   consulta nos canais oficiais e **registra** fonte, status
   (`sem-restricao` | `com-restricao` | `inconclusivo`), data/hora, quem
   consultou e evidência/print opcional. Sem registro, o status é
   **"não consultado"**.
   - Anatel: https://www.gov.br/anatel/pt-br/assuntos/celular-legal/consulte-sua-situacao
   - Celular Seguro: https://celularseguro.mj.gov.br (gov.br → "Celulares com Restrição")
   - IMEI na tela: discar `*#06#`. Dual SIM = consultar os dois IMEIs.
2. **Checklist do selo** (`evaluateSealChecklist` em
   `apps/web/src/lib/provenance.ts`): as duas consultas sem restrição e
   vigentes (validade na política, padrão 30 dias) para cada IMEI, laudo
   finalizado, bateria medida, fotos reais do aparelho (mínimo na
   política), foto do IMEI na tela, sem bloqueios iCloud/Google/MDM,
   sanitizado e nota fiscal de entrada registrada **ou** ausência
   declarada. Consulta vencida pede reconsulta; **"com restrição" revoga**
   o passaporte vigente na hora.
3. **Passaporte digital** (`/passaporte/[codigo]`, noindex, capability pelo
   código/QR): aparelho, grade com rótulo honesto (G1 Como Novo … G5 Para
   peças/com defeito), bateria %/ciclos, fotos, testes, consultas com
   data/hora, nota fiscal, reparos, timeline (entrada → testes/laudo →
   consultas → reparos → saída/destino), garantia, hash SHA-256 do snapshot
   de emissão, QR e **Certificado Digital de Procedência em PDF**
   (`/api/passaporte/[codigo]/pdf`).
4. **Página pública `/procedencia`**: "Aqui você não compra no escuro.
   Consulte o IMEI você mesmo." — tutorial `*#06#`, os dois canais oficiais,
   validador de IMEI (só formato/Luhn, **não armazena** o número), como
   funciona o selo, garantia e limites honestos.
5. **Fluxo do parceiro** (`/parceiro`): painel de procedência ao lado da
   vistoria — registrar consulta, IMEI 2, nota fiscal, reparo, checklist
   com faltantes e botão de emitir (bloqueado até completar). Ciclos de
   bateria e foto do IMEI entram no formulário de vistoria (antes de
   finalizar o laudo, que é imutável).

## Política é configuração

`data/trust-policy.json` concentra validade da consulta, meses de garantia,
dias de arrependimento, mínimo de fotos, links oficiais e rótulos de grade
— mesmo princípio de "preço é configuração, nunca código". Leitura em
`apps/web/src/lib/trust-policy.ts` (fallback idêntico só para ambiente sem o
arquivo, padrão de `prices.ts`).

## Privacidade (LGPD)

- Passaporte público sem dados do dono anterior: sem nome/CPF, sem
  `costCenter`/`assetTag` internos, sem e-mail de quem consultou (só o
  rótulo da organização).
- IMEI completo só na página/API do passaporte (código/QR, noindex, fora do
  sitemap e bloqueado no robots). Listagens e laudo seguem mascarados; o
  book do lote mostra só o **status** do passaporte, nunca o código.
- Validador público não persiste nem registra o IMEI digitado.

## Exemplo de demonstração

O seed sintético cria um aparelho fictício com passaporte de exemplo
(`/passaporte/EXEMPLO-DEMO`), rotulado **"Demonstração — dados fictícios,
não é consulta real"** na página, no PDF e nos registros (flag `synthetic`;
consulta sintética nunca conta para emissão real).

## Limites honestos / o que falta para produção

- **Nenhuma consulta oficial real foi feita** nesta implementação — o fluxo
  registra consultas manuais futuras. "Sem restrição na data da consulta"
  não é garantia absoluta de procedência (dito na página, no passaporte e
  no PDF).
- **Upload real de fotos/evidências** continua por URL (sem EXIF, como o
  laudo já fazia); produção pede storage (S3/MinIO) com remoção de EXIF no
  servidor e moderação de evidência.
- **Domínio/deploy** não foram feitos aqui (decisão do agente principal);
  o repositório é público, o site público ainda não está confirmado.
- **Jurídico**: textos de garantia/arrependimento e do selo precisam de
  revisão antes de uso comercial; a exigência à vendedora parceira precisa
  estar em contrato/termo do parceiro.
- Persistência segue o padrão atual (store em memória + snapshot); campos
  novos são opcionais e snapshots antigos restauram sem migração.
- Importação de lote (CSV/XLSX) ainda não traz IMEI 2/nota fiscal — hoje
  entram pelo painel de procedência do parceiro.

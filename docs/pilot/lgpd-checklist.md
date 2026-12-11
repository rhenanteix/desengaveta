# Checklist LGPD operacional do piloto (Fase 3.1)

> **Modelo — requer revisão profissional.** Não afirma conformidade com a LGPD
> nem com nenhuma norma. Validar cada item com jurídico antes do primeiro
> aparelho real.

## O que é dado pessoal neste produto

- IMEI/identificadores do aparelho, fotos (metadados EXIF), nomes/e-mails/
  telefones de contatos, CNPJ de organizações, laudos vinculados a pessoas.

## Antes do piloto

- [ ] Jurídico revisou política de privacidade e termos (modelos atuais em
      `/privacidade` e `docs/retention-lgpd.md`).
- [ ] Papéis definidos: quem é controlador/operador em cada ponta (cliente,
      parceiro técnico, plataforma) — registrar no termo de piloto (Marco C).
- [ ] Finalidade e base legal registradas por tratamento (execução do contrato
      de piloto, consentimento de leads, etc. — definição do jurídico).
- [ ] Prazos de retenção definidos por tipo de dado (`RETENTION_DAYS` hoje só
      cobre leads) e aprovados pelo jurídico.
- [ ] Encarregado/canal do titular definido e publicado.

## Durante o piloto

- [ ] Coletar só o necessário (sem IMEI de aparelhos fora do escopo, sem fotos
      de pessoas/documentos).
- [ ] Consentimento registrado (texto, versão e data) — leads já fazem;
      estender o padrão a novos formulários do piloto (Marco C: pesquisas).
- [ ] Exportações de análise **anonimizadas**: IMEI com hash + sal rotativo,
      sem nomes, sem fotos, sem e-mails (Marco B, dicionário de dados).
- [ ] Logs sem dados pessoais (logger com redação, `lib/log.ts`).
- [ ] Acesso por papel (menor privilégio); nada de dado real em staging/demo.
- [ ] Dados sintéticos marcados (`is_synthetic=true`) e nunca misturados.

## Direitos do titular (operacional)

- [ ] Canal de exercício de direitos (acesso, correção, exclusão) — responder
      nos prazos do jurídico.
- [ ] Exclusão de leads: painel admin (já existe). Exclusão de dados de lote/
      aparelho/fotos: implementar ao ligar o banco real (Marco B) e testar.
- [ ] Retenção: executar o job (`POST /api/admin/retention`) em rotina
      documentada e registrar execuções (data, quem, quantos removidos).

## Incidentes

- [ ] Seguir `docs/pilot/plano-de-incidentes.md` (Marco C) e a orientação do
      jurídico sobre comunicação à autoridade/titulares quando aplicável.
- [ ] Preservar evidências sem espalhar o dado pessoal envolvido.

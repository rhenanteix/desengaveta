# Retenção e LGPD — Desengaveta / Aferi

> **Aviso: requer revisão jurídica.** Este documento descreve as medidas
> técnicas adotadas no projeto; não afirma conformidade legal com a LGPD ou
> com qualquer outra norma. Textos jurídicos (política de privacidade,
> termos, consentimentos) são modelos e precisam de revisão por profissional
> habilitado antes de publicar ou operar com dados reais.

## Dados pessoais tratados

| Dado | Onde | Observação |
| --- | --- | --- |
| Nome, e-mail, WhatsApp/telefone | `leads`, `users` | Cadastro de leads e contas. |
| IMEI | `devices.imei` | Identificador do aparelho; tratado como dado pessoal. |
| Fotos de vistoria | `inspection_photos` (storage S3/MinIO) | Podem conter reflexos, telas e marcas pessoais; EXIF é removido no upload. |
| Dados da empresa | `organizations` | Documento (CNPJ) só quando informado. |

Minimização: os formulários pedem apenas os campos necessários ao fluxo.

## Consentimento

- Formulários de lista de espera e de interesse B2B exigem consentimento
  explícito (checkbox obrigatório).
- O consentimento é registrado com texto, versão e data/hora
  (`leads.consent_text`, `consent_version`, `consented_at`).
- Mudança no texto do consentimento gera nova versão; registros antigos
  mantêm a versão que o titular aceitou.

## Retenção

- Prazo configurável: `RETENTION_DAYS` (padrão 365 dias), também presente em
  `data/pricing-config.sample.json` (`retentionDays`).
- Um job de limpeza remove (ou anonimiza, conforme decisão jurídica) dados
  de titulares após o prazo, respeitando obrigações de guarda que a revisão
  jurídica indicar.
- Eventos append-only (`events`) registram transições de negócio, não dados
  pessoais sensíveis: payloads não devem conter IMEI completo, e-mails ou
  fotos.

## Direitos do titular

- **Exportação:** o titular pode pedir a exportação dos seus dados; a rota
  admin exporta leads em CSV e o processo de exportação de lote é
  documentado para o operador.
- **Exclusão:** existe endpoint para exclusão de lead a pedido do titular.
  A exclusão de dados de lote/certificado segue processo do operador, pois
  certificados e eventos de auditoria podem ter guarda obrigatória — decisão
  a ser confirmada na revisão jurídica.
- **Verificação pública:** `/verificar/[codigo]` confirma a autenticidade
  de um certificado **sem expor dados pessoais**.

## Medidas técnicas

- Isolamento multi-tenant por `org_id` em toda consulta de negócio.
- Upload de fotos por URL assinada, com limites de tipo e tamanho e remoção
  de EXIF.
- Senhas/segredos nunca entram no repositório (`.env.example` só tem exemplos).
- Logs estruturados sem dados pessoais.

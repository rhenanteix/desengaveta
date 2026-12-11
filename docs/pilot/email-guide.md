# E-mail transacional do piloto (Fase 3.1)

> Guia operacional de provedor/domínio. Modelos de mensagem por etapa do
> piloto serão detalhados no Marco B (`docs/pilot/message-templates.md`) e na
> interface; aqui ficam domínio, autenticação e configuração.

## Provider configurável

- Padrão do projeto: **Resend** (`RESEND_API_KEY` + `EMAIL_FROM`), com
  fallback de console **somente em dev** (o link mágico aparece na tela).
- Trocar de provider = trocar as variáveis de ambiente; o envio transacional
  do piloto deve ser feito por uma interface única (nunca espalhar chamadas
  de SDK pelas rotas). Em produção sem chave configurada, **não** operar:
  sem e-mail, convites/links mágicos não chegam.

## Domínio (SPF, DKIM, DMARC)

No DNS do domínio remetente (ex.: `contato@desengaveta.com.br`), publicar:

1. **SPF** (`TXT` no host `@` ou no subdomínio de envio): incluir o provedor
   (`include:_spf.resend.com` ou o equivalente do provedor escolhido).
   Um único SPF por nome; não usar `+all`.
2. **DKIM**: gerar no provedor (Resend → Domains) e publicar a(s) chave(s)
   `TXT/CNAME` (`resend._domainkey`) exatamente como o painel indicar.
   Assinatura DKIM no envio: ligar no provedor.
3. **DMARC** (`_dmarc`): começar em monitoramento
   (`v=DMARC1; p=none; rua=mailto:dmarc@…`) e subir para `quarantine`/`reject`
   após validar os relatórios de agregação — decisão registrada aqui com data:

   | Data | Domínio | Política | Quem validou |
   | --- | --- | --- | --- |
   | _(preencher ao provisionar)_ | | `p=none` → `p=reject` | |

- Remetente `EMAIL_FROM` deve estar no domínio autenticado (SPF+DKIM alinhados).
- Subdomínio de envio (ex.: `enviar.`/`mail.`) é aceitável se o provedor
  recomendar; documentar o escolhido acima.

## Verificação antes do piloto

- [ ] Enviar e-mail de teste para caixa externa e conferir cabeçalhos
      (SPF=pass, DKIM=pass, DMARC=pass) no provedor de destino.
- [ ] Link mágico de convite chega em < 1 min e não cai em spam em testes
      com os principais provedores de caixa.
- [ ] `NEXTAUTH_URL` do ambiente bate com o domínio dos links (sem localhost).
- [ ] E-mails sem dados pessoais desnecessários (nunca IMEI completo, foto
      ou laudo interno em corpo de e-mail).

## Modelos (resumo — detalhes no Marco B/C)

Convite de acesso, aviso de etapa do lote, link de pesquisa pós-lote e avisos
operacionais usam os mesmos templates copiáveis de
`docs/pilot/message-templates.md`, com remetente único e assunto claro.

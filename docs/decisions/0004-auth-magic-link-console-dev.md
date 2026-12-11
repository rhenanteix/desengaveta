# ADR 0004 — Login por e-mail com link mágico (Auth.js), provedor de console em dev

- **Status:** aceito
- **Data:** 2026-12-11
- **Contexto:** o projeto precisa de login para os portais (`/empresa`,
  `/parceiro`, `/comprador`, `/admin`) sem gerenciar senhas de usuários e sem
  depender de um provedor externo para rodar em desenvolvimento.
- **Decisão:** usar Auth.js com login por e-mail com link mágico. Em
  desenvolvimento, o provedor de e-mail é o console (o link é impresso no
  log, sem envio real); em produção, o mesmo fluxo usa o Resend
  (`RESEND_API_KEY`, `EMAIL_FROM`). A sessão identifica o usuário; a
  autorização (o que ele pode ver/fazer) é feita por membership
  (`memberships`: usuário ↔ organização ↔ papel), nunca pela sessão.
- **Consequências:**
  - Sem senhas armazenadas no projeto; sem recuperação de senha própria.
  - Dev não precisa de conta de e-mail para testar login.
  - Produção exige `NEXTAUTH_URL`, `NEXTAUTH_SECRET` e Resend configurado
    (ver `docs/deploy.md`).
  - Convites de usuários por e-mail reutilizam o mesmo fluxo de link mágico.
  - Alternativas consideradas: login/senha próprio (descartado — mais
    superfície de segurança e mais código) e login social (descartado —
    desnecessário para o público B2B inicial).

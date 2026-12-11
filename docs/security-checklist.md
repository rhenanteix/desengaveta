# Checklist de segurança — Desengaveta / Aferi (Fase 3.1)

> Modelo operacional interno. **Não afirma conformidade** com nenhuma norma.
> Revisão de segurança profissional é pendência antes do piloto com dados reais.

## Dependências

- [ ] `pnpm audit` sem vulnerabilidades altas/críticas conhecidas (registrar data).
- [ ] Dependências fixadas por lockfile (pnpm); atualizações em PR com testes.
- [ ] Nenhum segredo no repositório (`.env*` fora do git; `.env.example` só com placeholders).

## Transporte e cabeçalhos

- [x] HTTPS obrigatório em produção (provedor); HSTS em produção (`next.config.js`).
- [x] `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`,
      `Referrer-Policy: strict-origin-when-cross-origin`.
- [x] `Permissions-Policy`: câmera só do próprio site (`camera=(self)`, usada
      pela vistoria em campo), microfone/geolocalização negados.
- [ ] CSP avaliada antes de endurecer (Next.js inline) — pendência registrada.

## Sessões e autenticação

- [x] Links mágicos (página de login) com expiração; sessão em cookie httpOnly.
- [x] Rate limit por rota + IP (`rateLimitGuard`) em auth e formulários —
      conferir limites ao subir o piloto (não afrouxar sem registrar o porquê).
- [ ] Em produção, **nunca** devolver o link mágico na resposta (só dev):
      conferir `APP_ENV`/ambiente no endpoint de auth antes do go-live.
- [ ] Troca de `NEXTAUTH_SECRET` se houver qualquer suspeita de vazamento;
      um segredo por ambiente.

## Autorização (menor privilégio)

- [x] RBAC por papel (admin/empresa/parceiro/comprador) + isolamento por
      `org_id` no store (`store.test.ts` cobre empresa×empresa, parceiro
      pré-atribuição e comprador vendo rascunho).
- [x] Rotas admin novas (rodadas, versões de preço) exigem papel `admin`.
- [ ] Revisar cada rota nova do piloto (Marcos B/C) contra a matriz de papéis
      antes de liberar.

## Uploads e arquivos

- [x] Bucket privado; upload deve usar URLs assinadas de curta duração
      (configurar no provedor ao provisionar o piloto — Marco B, fotos).
- [x] Fotos de vistoria com remoção de EXIF já previstas no fluxo atual;
      manter (metadados podem conter localização).
- [ ] Validar tipo/tamanho de upload no servidor (nunca confiar na extensão
      do cliente) ao ligar o upload real de fotos (Marco B).

## CORS

- [x] App de origem única (sem CORS aberto): rotas `/api/*` não emitem
      `Access-Control-Allow-Origin: *`. Não adicionar CORS sem necessidade
      registrada; se precisar, origem explícita do ambiente, sem credenciais `*`.

## Logs e dados pessoais

- [x] Logger estruturado com redação de IMEI/e-mail/nome/telefone/documento/
      segredos (`lib/log.ts`, com testes). Nunca logar payload com PII.
- [x] Exportações de análise anonimizadas (Marco B): IMEI com hash+sal, sem
      nomes nem fotos. Dados reais nunca commitados.
- [ ] Revisar telemetria/analytics: só agregados, sem identificadores pessoais.

## Banco e armazenamento

- [x] Backups com `pnpm ops:backup` + restore-drill em staging (docs/deploy.md).
- [ ] Credenciais do Postgres com menor privilégio possível (o app não precisa
      de superusuário); rotação ao desligar um operador.
- [ ] Bucket de staging ≠ bucket de produção; nenhum dado real em staging.

## Retenção e direitos do titular (LGPD — modelo, requer revisão profissional)

- [x] Job de retenção executável (`/api/admin/retention`, `purgeOldLeads`)
      com testes; exclusão lead a lead no painel.
- [x] Consentimento registrado com texto/versão/data nos leads.
- [ ] Exportação e exclusão por titular (aparelhos/fotos) ao ligar o banco
      real — desenhar no Marco B e validar com jurídico.
- [ ] Ver `docs/pilot/lgpd-checklist.md` completo antes do primeiro aparelho real.

## Resposta a incidentes

- [ ] Canal e responsável definidos (ver `docs/pilot/plano-de-incidentes.md`, Marco C).
- [ ] Em vazamento suspeito: rotacionar segredos, revogar sessões, preservar
      evidências (logs já redigidos) e acionar o responsável jurídico.

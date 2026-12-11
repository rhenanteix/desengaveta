# Guia de deploy — Desengaveta / Aferi (Fase 3.1)

## Arquitetura

- **App:** Vercel (Next.js, App Router) — ou containers simples.
- **Banco:** Postgres gerenciado (16+). **Dois ambientes separados**
  (staging e production): bancos, buckets, segredos e domínios distintos.
  Nada de dado real em staging; nada de seed/demo em production.
- **Armazenamento:** bucket S3-compatível separado por ambiente
  (fotos de vistoria, PDFs).
- **E-mail:** provider transacional configurável (Resend por padrão, ver
  `docs/pilot/email-guide.md`). Sem chave, só o fallback de console — **não
  usar em produção**.
- Sem Kubernetes: serverless/containers simples.

## Variáveis de ambiente

Copie `.env.example` e preencha **no provedor** (nunca commite segredos).
Staging e production têm conjuntos separados das mesmas variáveis.

| Variável | Obrigatória | Observação |
| --- | --- | --- |
| `APP_ENV` | sim | `staging` ou `production` (guarda do restore-drill e logs). |
| `DATABASE_URL` | sim | Postgres do ambiente; com ela, o web persiste snapshot em `app_state` (ADR 0010). |
| `DATABASE_SSL` | conforme provedor | `true` quando o Postgres gerenciado exigir SSL (migrations e runtime). |
| `NEXTAUTH_URL` | sim | URL pública do ambiente. |
| `NEXTAUTH_SECRET` | sim | Segredo aleatório longo por ambiente. |
| `ADMIN_EMAIL` | sim | Administrador inicial. |
| `MAINTENANCE_MODE` | não | `true` → tudo (exceto `/api/health` e `/api/ready`) responde 503. |
| `FEATURE_PILOT_ROUNDS`, `FEATURE_PRICE_VERSIONS`, `FEATURE_SYNTHETIC_DEMO` | não | Flags do piloto (padrão: ligados). |
| `PRICE_DATA_VERIFIED` | não | Exige `true` **e** versão ativa publicada/revisada + base verificada com proveniência (condições acumuladas). Qualquer outro caso: "valores de exemplo". Ver `docs/pilot/price-data-guide.md`. |
| `RESEND_API_KEY`, `EMAIL_FROM` | sim (prod) | E-mail transacional com remetente verificado. |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` | sim | Bucket do ambiente. |
| `RETENTION_DAYS` | não | Padrão 365 (requer revisão jurídica). |
| `DEMO_MODE` | não | `false` em produção. |
| `SENTRY_DSN` | não | Se definido, capture erros nele; senão, log estruturado basta. |
| `BACKUP_DIR`, `PG_DUMP_BIN`, `PG_RESTORE_BIN` | não | Backup/restore (abaixo). |

## Passos (por ambiente)

1. Crie Postgres e bucket **do ambiente**.
2. Configure as variáveis no provedor (Vercel → Settings → Environment Variables).
3. Migrations:

   ```bash
   DATABASE_URL="<url-do-ambiente>" pnpm db:migrate
   ```

4. Deploy do app (`git push` na branch de deploy ou deploy manual).
5. Verifique `GET /api/health` e `GET /api/ready` (este último checa store,
   preços carregáveis e alcance TCP do Postgres quando configurado).
6. Seed **somente** em demonstração/staging — nunca em production com dados reais.

## Backup e restauração

- **Banco:** `pnpm ops:backup` (pg_dump formato customizado em `BACKUP_DIR`,
  padrão `./backups/` — fora do git). Em dev local sem `pg_dump` compatível,
  o script usa o `pg_dump` do container `postgres` do compose.
- **Agendamento:** lance `pnpm ops:backup` diariamente via cron/CI do provedor
  **e** ative o backup automático do Postgres gerenciado. Guarde fora do
  provedor primário, com retenção definida pela operação (modelo — requer
  revisão profissional).
- **Armazenamento (bucket):** ative versionamento do bucket no provedor S3;
  o backup de objetos segue a política do provedor (documentar o passo a passo
  do provedor escolhido ao provisionar).
- **Teste de restauração (staging):**

  ```bash
  APP_ENV=staging \
  DATABASE_URL="postgres://…@host-staging:5432/desengaveta_staging" \
  RESTORE_DRILL_DATABASE_URL="postgres://…@host-staging:5432/desengaveta_staging_drill" \
  pnpm ops:restore-drill
  ```

  O drill despeja a origem, cria o banco `*_drill`, restaura, confere a
  tabela `organizations` e apaga o destino. Guardas: exige `APP_ENV=staging`
  (ou `ALLOW_RESTORE_DRILL=true` em dev), destino terminando em `_drill` e
  origem ≠ destino. **Nunca rode contra produção.** Rode o drill a cada
  release relevante e registre o resultado (data, quem, nº de organizações).

## Modo de manutenção

Defina `MAINTENANCE_MODE=true` no ambiente e faça novo deploy/reinício:
todas as rotas (exceto `/api/health`, `/api/ready` e assets) respondem
`503` com `Retry-After: 120`. Desligue ao concluir. Útil antes de migrations
destrutivas.

## Observabilidade

- Logs: uma linha JSON por evento (`apps/web/src/lib/log.ts`), **sem dados
  pessoais** (IMEI/e-mail/nome/telefone/documento/segredos redigidos).
- Erros: com `SENTRY_DSN` definido, ligue a captura no provedor; sem ele,
  trate pelos logs. Nunca logue payloads de negócio com PII.
- Uptime: monitore externamente `/api/health` (liveness) e `/api/ready`
  (readiness) a cada 1–5 min; alerta após 2 falhas consecutivas (procedimento
  do provedor de monitoramento escolhido — documentar ao provisionar).

## Checklist de pré-lançamento (produção)

- [ ] `APP_ENV=production`; banco e bucket **separados** de staging.
- [ ] `PRICE_DATA_VERIFIED` fora do modo kill-switch **somente** com versão
      de tabela PUBLISHED e revisada (ver guia de preços).
- [ ] Política de privacidade/termos revisados por profissional jurídico.
- [ ] Domínio, HTTPS e e-mail com SPF/DKIM/DMARC (ver email-guide).
- [ ] `DEMO_MODE=false`; bucket privado (URLs assinadas para upload).
- [ ] Backup do banco ativado + primeiro `pnpm ops:backup` do ambiente.
- [ ] Restore-drill executado em staging e registrado.
- [ ] `/api/health` e `/api/ready` monitorados; logs sem dados pessoais.
- [ ] Checklist de segurança (`docs/security-checklist.md`) revisado.

## Limitações conhecidas (honestidade)

- **Persistência (PR #4, reconciliada):** com `DATABASE_URL`, o web persiste
  o snapshot do store+sessões na tabela `app_state` via Drizzle (autosave),
  além do espelho relacional de leads — reiniciar/redeployar não apaga mais
  (provado com Postgres real + restart). Sem `DATABASE_URL`, modo memória de
  demo (fallback dev/teste). O snapshot assume **uma instância ativa**
  (ADR 0010): antes do piloto com lotes reais em produção, ou migração
  relacional completa ou instância única (container).
- As rotas admin de importação de preços persistem em `data/` (container);
  em serverless isso é efêmero — o caminho definitivo é `price_entries` no
  banco + arquivo revisado em PR.
- Publicação: `vercel.json` na raiz já traz install/build do monorepo;
  conferir `/api/health` com `"persistence":"postgres"` após o deploy e
  fazer smoke de lead (enviar contato, redeployar, confirmar no admin).
  Em Postgres gerenciado, migrations com `DATABASE_SSL=true` quando o
  provedor exigir SSL.

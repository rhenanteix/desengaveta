# Guia de deploy — Desengaveta / Aferi

Estado em 2026-12-11: código pronto para publicar (build de produção verde,
persistência no Postgres provada com restart). Falta só o que depende de
conta/domínio do Rhenan — checklist no fim. Nada foi publicado ainda.

## Arquitetura

- **App:** Vercel (Next.js) — `vercel.json` na raiz já traz install/build
  do monorepo. Alternativa: container simples rodando `next start`.
- **Banco:** Postgres gerenciado (Neon, Supabase, Railway ou similar).
  Com `DATABASE_URL`, o web persiste tudo (ver ADR 0008); sem, modo
  memória de demo — **nunca** publicar sem `DATABASE_URL`.
- **E-mail:** Resend (link mágico de login). Sem `RESEND_API_KEY`, ninguém
  recebe link em produção.
- **Storage S3:** fotos de vistoria ainda são URLs; bucket entra quando o
  upload for ligado (variáveis já previstas no `.env.example`).

## Passo a passo (publicação)

1. **Banco:** criar Postgres gerenciado, copiar a connection string.
2. **Migrations** (da sua máquina, uma vez):
   ```bash
   DATABASE_URL=<connection-string> DATABASE_SSL=true pnpm db:migrate
   ```
   Não rodar `pnpm db:seed` em produção (é dado de demonstração).
3. **Vercel:** importar o repositório, root na raiz do repo (o
   `vercel.json` cuida do resto), e configurar as variáveis abaixo.
4. **Deploy** e conferir `https://<dominio>/api/health`:
   deve responder `"persistence":"postgres"`.
5. **Domínio:** apontar o DNS na Vercel e ajustar `NEXTAUTH_URL` para a
   URL final; redeployar.
6. **Teste de fumaça:** enviar contato/newsletter na landing, redeployar,
   confirmar que o lead continua no admin; pedir link mágico e confirmar
   que o e-mail chega.

## Variáveis de ambiente (produção)

| Variável | Obrigatória | Observação |
| --- | --- | --- |
| `DATABASE_URL` | sim | Postgres gerenciado. |
| `DATABASE_SSL` | sim | `true` na maioria dos provedores. |
| `NEXTAUTH_URL` | sim | URL pública final. |
| `NEXTAUTH_SECRET` | sim | Segredo aleatório longo. |
| `ADMIN_EMAIL` | sim | E-mail do administrador. |
| `RESEND_API_KEY` | sim | Sem ela, link mágico não é enviado. |
| `EMAIL_FROM` | sim | Remetente verificado no Resend. |
| `PRICE_DATA_VERIFIED` | sim | `false` até a base real de preços. |
| `DEMO_MODE` | sim | `false` em produção pública. |
| `S3_*` | não ainda | Quando o upload de fotos for ligado. |
| `PLAUSIBLE_DOMAIN` | não | Analytics sem cookies; vazio desativa. |
| `RETENTION_DAYS` | não | Padrão 365 (requer revisão jurídica). |

## Rodar local com banco

```bash
pnpm db:up        # Postgres + MinIO (docker-compose)
pnpm db:migrate
DATABASE_URL=postgres://desengaveta:desengaveta@localhost:5432/desengaveta pnpm dev
curl localhost:3000/api/health   # "persistence":"postgres"
```

Sem `DATABASE_URL`, `pnpm dev` roda em modo memória (demo).

## Checklist — só o Rhenan pode fazer

- [ ] Conta Vercel (ou provedor escolhido) conectada ao GitHub.
- [ ] Conta do Postgres gerenciado + connection string.
- [ ] Domínio registrado e DNS apontado; checar INPI e @desengaveta.
- [ ] Conta Resend + domínio de envio verificado (SPF/DKIM).
- [ ] Preencher as variáveis acima no provedor (nunca no repo).
- [ ] Custos: planos gratuitos costumam bastar para a vitrine; domínio é
      o custo certo. Conferir preços atuais antes de assinar plano pago.
- [ ] Revisão jurídica de privacidade/termos antes de divulgar.

## Riscos conhecidos

- Persistência por snapshot assume **uma instância** (ADR 0008). Na
  Vercel serverless pode haver várias instâncias: para a vitrine de
  dezembro o risco prático é baixo, mas antes do piloto com lotes reais
  é preciso a migração relacional ou instância única (container).
- Backups: ativar no provedor do Postgres.

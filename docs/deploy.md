# Guia de deploy — Desengaveta / Aferi

## Arquitetura de produção

- **App:** Vercel (Next.js, App Router) — ou containers simples.
- **Banco:** Postgres gerenciado (qualquer provedor com Postgres 16+).
- **Armazenamento:** bucket S3-compatível (fotos de vistoria, PDFs).
- **E-mail:** Resend (com fallback no console em dev).
- Sem Kubernetes: app serverless/containers simples, conforme o princípio 7
  da arquitetura.

## Variáveis de ambiente (produção)

Copie `.env.example` e preencha com valores reais no provedor de deploy.
Nunca commite segredos.

| Variável | Obrigatória | Observação |
| --- | --- | --- |
| `DATABASE_URL` | sim | Postgres gerenciado, com SSL quando o provedor exigir. |
| `NEXTAUTH_URL` | sim | URL pública do app (ex.: `https://desengaveta.exemplo`). |
| `NEXTAUTH_SECRET` | sim | Segredo aleatório longo, gerado no deploy. |
| `ADMIN_EMAIL` | sim | E-mail do administrador inicial. |
| `PRICE_DATA_VERIFIED` | sim | `false` até a base real de preços estar no ar (ver `docs/price-data.md`). |
| `RESEND_API_KEY` | sim | E-mail transacional; sem ela, só o fallback de console (não usar em produção). |
| `EMAIL_FROM` | sim | Remetente verificado no Resend. |
| `S3_ENDPOINT`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_REGION` | sim | Bucket de fotos e PDFs. |
| `PLAUSIBLE_DOMAIN` | não | Analytics sem cookies de terceiros; vazio desativa. |
| `RETENTION_DAYS` | não | Padrão 365; ver `docs/retention-lgpd.md` (requer revisão jurídica). |
| `DEMO_MODE` | não | `false` em produção. |

## Passos

1. Crie o banco Postgres gerenciado e o bucket S3.
2. Configure as variáveis no provedor (Vercel → Settings → Environment
   Variables).
3. Rode as migrations contra o banco de produção:

   ```bash
   DATABASE_URL="<url-de-producao>" pnpm db:migrate
   ```

4. Faça o deploy (`git push` na branch de deploy ou deploy manual na Vercel).
5. Verifique a rota de health e a página pública `/verificar/DEMO-0001`
   (código de demonstração; em produção, use um certificado real).
6. Rode o seed **somente** em ambiente de demonstração — nunca em produção
   com dados reais.

## Checklist de pré-lançamento

- [ ] `PRICE_DATA_VERIFIED=true` somente com base real verificada.
- [ ] Política de privacidade e termos revisados por jurídico
      (requer revisão jurídica).
- [ ] Domínio configurado e HTTPS ativo.
- [ ] E-mail (Resend) com remetente verificado.
- [ ] Bucket S3 com acesso restrito (URLs assinadas para upload).
- [ ] `DEMO_MODE=false`.
- [ ] Backups do banco ativados no provedor gerenciado.
- [ ] Job de limpeza por retenção configurado (ver `docs/retention-lgpd.md`).
- [ ] Logs estruturados e rota de health monitorados.

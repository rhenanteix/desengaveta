# Checklist de lançamento — Desengaveta / Aferi

## Domínio e presença

- [ ] Domínio definido e registrado.
- [ ] DNS apontado e HTTPS ativo.
- [ ] Perfil do Instagram criado/confirmado (hoje placeholder configurável
      em `data/brands.json`).
- [ ] Links do rodapé conferidos (repositório, privacidade, Instagram).

## Produto

- [ ] Landing, simulador e formulários testados em mobile e desktop.
- [ ] Arte final do mascote em `public/brand/mascot.png` (hoje fallback SVG).
- [ ] Aviso "valores de exemplo" visível enquanto `PRICE_DATA_VERIFIED`
      não for `true`.
- [ ] Rota de health respondendo; logs estruturados ativos.

## Preços reais

- [ ] Base real de preços substituindo `data/prices.sample.json`
      (ver `docs/price-data.md`).
- [ ] Configuração de precificação revisada e versionada.
- [ ] `PRICE_DATA_VERIFIED=true` somente após a verificação.
- [ ] Testes do motor passando com a base real.

## LGPD e jurídico — requer revisão jurídica

- [ ] Política de privacidade revisada por jurídico.
- [ ] Termos de uso revisados por jurídico.
- [ ] Textos de consentimento dos formulários revisados.
- [ ] Processo de exportação/exclusão de dados do titular testado.
- [ ] Job de limpeza por retenção configurado (`RETENTION_DAYS`).

## Contas e operação

- [ ] Conta de e-mail transacional (Resend) com remetente verificado.
- [ ] Banco Postgres gerenciado com backups ativos.
- [ ] Bucket S3 com acesso restrito (URLs assinadas).
- [ ] Registro de marca no INPI avaliado/iniciado.
- [ ] Monitoramento e alertas de erro configurados.

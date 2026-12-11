# Política de Segurança — Desengaveta / Aferi

## Como reportar uma vulnerabilidade

Se você encontrar uma vulnerabilidade de segurança, **não abra uma issue
pública**. Envie um e-mail para o endereço de contato de segurança indicado
no repositório (ou abra uma issue privada / security advisory no GitHub) com:

- descrição do problema e impacto estimado;
- passos para reproduzir (sem dados reais de terceiros);
- versão/branch afetada, se souber.

Responderemos com a confirmação de recebimento e, quando houver correção,
publicaremos um resumo no changelog. Dê um prazo razoável para a correção
antes de qualquer divulgação pública.

## O que não fazer

- Não acesse, modifique ou exclua dados de outras pessoas.
- Não use credenciais ou dados reais de terceiros em testes.
- Não commite segredos: chaves, tokens e senhas não entram no repositório.
  Variáveis novas vão para `.env.example` apenas com valores de exemplo.

## Escopo e limites

- Este projeto **não afirma conformidade legal, certificação de segurança ou
  conformidade com LGPD, normas fiscais ou outros regimes**. Temas jurídicos
  levam o aviso "requer revisão jurídica" na documentação.
- IMEI e fotos de aparelhos são tratados como dados pessoais; veja
  [docs/retention-lgpd.md](docs/retention-lgpd.md).
- Dependências são atualizadas de forma rotineira; reports de dependências
  vulneráveis são bem-vindos via o canal acima.

# Como contribuir

Obrigado por querer contribuir com o Desengaveta / Aferi. Este guia vale para
código, documentação e dados de preço.

## Antes de começar

- Leia o [README](README.md) e o [STATUS](docs/STATUS.md).
- Issues: use os templates (bug, ideia, contribuição de dados de preço).
- Perguntas e propostas de mudança no padrão Aferi Spec seguem o processo de
  RFC em [docs/spec/rfc-process.md](docs/spec/rfc-process.md).

## Fluxo de trabalho

1. Crie uma branch a partir de `main`, por marco: `feat/<marco>-<resumo>`,
   `fix/<resumo>`, `docs/<resumo>`.
2. Commits pequenos, em inglês, no padrão Conventional Commits
   (`feat:`, `fix:`, `docs:`, `test:`, `chore:`).
3. Antes de abrir o PR, rode na raiz:

   ```bash
   pnpm lint && pnpm typecheck && pnpm test && pnpm build
   ```

4. Abra um PR por marco, preenchendo o template de PR.

## Regras do projeto

- **Preço é configuração, nunca código.** Não hardcode valores de preço ou
  percentuais no motor; use arquivos/tabelas versionados.
- **Não invente preços de mercado.** Dados de exemplo levam
  `"source": "sample"` e a interface avisa que são valores de exemplo.
- **Não use marcas de terceiros** em nome, texto ou código do produto.
- **Não copie texto de padrões de terceiros.** Critérios de grading são
  descritos com palavras próprias; mapeamentos externos passam por revisão
  humana (ver [docs/spec/mapping.md](docs/spec/mapping.md)).
- **Não afirme conformidade legal.** Temas jurídicos levam o aviso
  "requer revisão jurídica".
- **Não commite segredos.** Use `.env.example` para documentar novas variáveis.
- **Não prometa preço, pagamento ou prazo** na vitrine além do que o produto
  realmente faz.
- Respeite a stack e as convenções do repositório; desvios vão para um ADR
  curto em `docs/decisions/`.

## Contribuição de dados de preço

Veja [docs/price-data.md](docs/price-data.md) e abra uma issue com o template
`dados-preco`. Não inclua dados pessoais (IMEI, e-mails, nomes).

## Código de conduta

Ao participar, você concorda com o [Código de Conduta](CODE_OF_CONDUCT.md).

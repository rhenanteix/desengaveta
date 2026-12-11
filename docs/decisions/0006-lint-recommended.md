# ADR 0006 — Lint: typescript-eslint recommended, não strictTypeChecked

- Status: aceito — 2026-12-11
- Contexto: o `strictTypeChecked` gerava 30+ erros em código legítimo de mocks
  (métodos `async` sem `await`, template literals com números, arquivos de
  scripts/e2e fora de qualquer tsconfig) e travava o CI sem melhorar a
  segurança real — os testes e o `typecheck` (tsc strict) já cobrem tipos.
- Decisão: raiz usa `tseslint.configs.recommended` + `allowDefaultProject`;
  `apps/web` mantém o lint próprio do Next.js.
- Consequências: menos ruído no CI; tipos continuam verificados por `tsc --noEmit`.

import eslint from "@eslint/js";
import tseslint from "typescript-eslint";

export default tseslint.config(
  {
    ignores: [
      "**/dist/**",
      "**/node_modules/**",
      "**/.next/**",
      "**/coverage/**",
      // apps/web tem lint próprio (next lint + .eslintrc.json); o flat config
      // da raiz não deve disputar com ele.
      "apps/**",
    ],
  },
  eslint.configs.recommended,
  // strictTypeChecked foi avaliado e descartado: ele conflita com o
  // código de mocks (métodos async sem await, template literals com
  // números) e com arquivos fora de tsconfig (scripts, e2e). Usamos o
  // recommended; a segurança de tipos é garantida pelo typecheck.
  ...tseslint.configs.recommended,
  {
    // Sem projectService: o parser roda sem informação de tipos (o
    // typecheck do tsc strict já cobre tipos). Isso evita erros de
    // "not found by the project service" em scripts, e2e e configs.
    rules: {
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_" }],
      "@typescript-eslint/consistent-type-imports": "error",
      "no-console": ["warn", { allow: ["warn", "error"] }],
    },
  },
  {
    // CLIs e scripts: log no console é o comportamento esperado.
    files: ["scripts/**/*.ts", "packages/db/src/migrate.ts", "packages/db/src/seed.ts"],
    rules: { "no-console": "off" },
  },
  {
    files: ["**/*.test.ts", "**/vitest.config.ts"],
    rules: {
      "@typescript-eslint/no-non-null-assertion": "off",
      "no-console": "off",
    },
  },
);

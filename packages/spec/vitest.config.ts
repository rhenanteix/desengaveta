import { defineConfig } from "vitest/config";
import path from "path";

// Resolve workspace packages to source so unit tests never depend on
// dist/ build output (a fresh checkout has no dist/).
export default defineConfig({
  resolve: {
    alias: [
      { find: "@desengaveta/spec", replacement: path.resolve(__dirname, "../spec/src/index.ts") },
      { find: "@desengaveta/engine", replacement: path.resolve(__dirname, "../engine/src/index.ts") },
      { find: "@desengaveta/workflow", replacement: path.resolve(__dirname, "../workflow/src/index.ts") },
      { find: "@desengaveta/integrations", replacement: path.resolve(__dirname, "../integrations/src/index.ts") },
    ],
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});

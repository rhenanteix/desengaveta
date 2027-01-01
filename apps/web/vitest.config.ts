import { defineConfig } from "vitest/config";
import path from "path";

export default defineConfig({
  resolve: {
    alias: [
      { find: /^@\/(.*)$/, replacement: path.resolve(__dirname, "src/$1") },
      { find: "@desengaveta/spec", replacement: path.resolve(__dirname, "../../packages/spec/src/index.ts") },
      { find: "@desengaveta/engine", replacement: path.resolve(__dirname, "../../packages/engine/src/index.ts") },
      { find: "@desengaveta/workflow", replacement: path.resolve(__dirname, "../../packages/workflow/src/index.ts") },
      { find: "@desengaveta/integrations", replacement: path.resolve(__dirname, "../../packages/integrations/src/index.ts") },
      { find: "@desengaveta/db", replacement: path.resolve(__dirname, "../../packages/db/src/index.ts") },
    ],
  },
  test: {
    environment: "node",
    include: ["src/**/*.test.ts"],
  },
});

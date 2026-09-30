import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

// Same .env.local as Next (one per worktree); CI sets real env vars instead.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const INTEGRATION = "src/**/*.int.test.ts";

export default defineConfig({
  resolve: {
    alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) },
  },
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: ["src/**/*.test.ts", "eslint/**/*.test.ts", "scripts/**/*.test.ts"],
          exclude: [INTEGRATION],
        },
      },
      {
        extends: true,
        test: {
          name: "ui",
          include: ["src/**/*.test.tsx"],
          environment: "jsdom",
          setupFiles: ["src/test/rtl-cleanup.ts"],
        },
      },
      {
        // Against Docker Postgres, one database per worktree (scripts/dev-db.sh).
        extends: true,
        test: {
          name: "integration",
          include: [INTEGRATION],
          globalSetup: ["src/test/migrate.ts"],
          fileParallelism: false,
        },
      },
    ],
    coverage: {
      provider: "v8",
      include: ["src/domain/**/*.ts"],
      exclude: ["**/*.test.ts", "src/domain/__fixtures__/**"],
      // Domain code only (D6).
      thresholds: { lines: 90, branches: 90 },
    },
  },
});

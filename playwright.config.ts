import { existsSync } from "node:fs";

import { defineConfig, devices } from "@playwright/test";

import { BUILD_LOG, SERVER_LOG } from "./e2e/server-log";

// Same .env.local as Next (one per worktree); CI sets real env vars instead.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
// CI sets the commit; a local run may not. Tests read the same value through src/client/env.ts.
process.env.NEXT_PUBLIC_COMMIT ??= "e2e";

// Unlikely to clash with next dev (3000) or other worktrees' previews.
const PORT = 8799;
const CI = Boolean(process.env.CI);

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.test.ts",
  // One database and one server: tests run one at a time and reset the database.
  workers: 1,
  fullyParallel: false,
  forbidOnly: CI,
  retries: CI ? 2 : 0,
  reporter: CI ? [["github"], ["html", { open: "never" }]] : "list",
  use: {
    // https: the session cookie is Secure, which WebKit refuses over http://localhost.
    baseURL: `https://localhost:${PORT}`,
    ignoreHTTPSErrors: true,
    trace: "on-first-retry",
  },
  projects: [
    { name: "database", testMatch: "migrate.test.ts" },
    {
      name: "webkit-iphone-15",
      use: { ...devices["iPhone 15"] },
      dependencies: ["database"],
      testIgnore: "migrate.test.ts",
    },
    {
      name: "chromium-pixel-7",
      // The app plays audio on every card; keep it off the machine's speakers.
      use: { ...devices["Pixel 7"], launchOptions: { args: ["--mute-audio"] } },
      dependencies: ["database"],
      testIgnore: "migrate.test.ts",
    },
  ],
  // The OpenNext preview runs the built Worker in workerd, as production does.
  // The Worker's env: locally OpenNext bundles .env.local at build time; CI writes .dev.vars
  // (the process env does not reach the Worker, OpenNext turns wrangler's env loading off).
  // Its output goes to a file so tests can read the logged mail.
  webServer: {
    command: [
      "mkdir -p .wrangler",
      // Build output is kept apart from the preview's log and shown only when the build fails.
      `(pnpm exec opennextjs-cloudflare build > ${BUILD_LOG} 2>&1 || (cat ${BUILD_LOG} >&2 && exit 1))`,
      `pnpm exec opennextjs-cloudflare preview --port ${PORT} --local-protocol https > ${SERVER_LOG} 2>&1`,
    ].join(" && "),
    url: `https://localhost:${PORT}/api/health`,
    ignoreHTTPSErrors: true,
    reuseExistingServer: !CI,
    timeout: 300_000,
  },
});

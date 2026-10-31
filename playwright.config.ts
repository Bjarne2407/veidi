import { existsSync } from "node:fs";

import { defineConfig, devices } from "@playwright/test";

import { ADMIN_ID, BUILD_LOG, SERVER_LOG } from "./e2e/server-log";

// Same .env.local as Next (one per worktree); CI sets real env vars instead.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");
// CI sets the commit; a local run may not. Tests read the same value through src/client/env.ts.
process.env.NEXT_PUBLIC_COMMIT ??= "e2e";

const CI = Boolean(process.env.CI);
// The hosted job uses 8799. A local run goes through scripts/e2e.sh, which sets a per-worktree
// E2E_PORT and holds a machine-wide lock. Loading the config without it (knip, --list) must not
// throw, so the fallback is harmless and the web server command fails instead.
const PORT = CI ? 8799 : Number(process.env.E2E_PORT) || 8799;
const WRAPPER_CHECK =
  CI || process.env.E2E_PORT ? "true" : `(echo "run e2e with bash scripts/e2e.sh" >&2 && exit 1)`;

// scripts/e2e.sh sets this when .open-next/build-key matches the tree, so the build ci-local
// just made is reused. The hosted job never reuses.
const REUSE_BUILD = !CI && process.env.E2E_REUSE_BUILD === "1";

// The tests truncate every table of the database they run against.
const databaseHost = URL.canParse(process.env.DATABASE_URL ?? "")
  ? new URL(process.env.DATABASE_URL ?? "").hostname
  : "";
if (databaseHost !== "localhost" && databaseHost !== "127.0.0.1") {
  throw new Error(
    `e2e empties the database it runs against; DATABASE_URL must point at localhost, not "${databaseHost}"`,
  );
}
// With a key, src/server/mail.ts sends real mail; the tests read the sign-in codes from the log.
if (process.env.BREVO_API_KEY) {
  throw new Error("e2e reads sign-in codes from the server log; unset BREVO_API_KEY");
}

export default defineConfig({
  testDir: "e2e",
  testMatch: "*.test.ts",
  // One database and one server: tests run one at a time and reset the database.
  workers: 1,
  fullyParallel: false,
  // The full flows (lesson, save, second device, axe on each screen) take 10 to 20 s locally and
  // went past the default 30 s on a slow CI runner.
  timeout: 90_000,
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
      // e2e/fixtures.ts silences every project; the flag is a second net for Chromium.
      use: { ...devices["Pixel 7"], launchOptions: { args: ["--mute-audio"] } },
      dependencies: ["database"],
      testIgnore: "migrate.test.ts",
    },
  ],
  // The OpenNext preview runs the built Worker in workerd, as production does.
  // The Worker's env: locally OpenNext bundles .env.local at build time; CI writes .dev.vars
  // (the process env does not reach the Worker, OpenNext turns wrangler's env loading off).
  // ADMIN_USER_IDS is passed to wrangler with --var, so it is the same locally and in CI.
  // Its output goes to a file so tests can read the logged mail.
  // With REUSE_BUILD the build step is left out and the preview serves the existing .open-next.
  webServer: {
    command: [
      WRAPPER_CHECK,
      "mkdir -p .wrangler",
      // Build output is kept apart from the preview's log and shown only when the build fails.
      REUSE_BUILD
        ? ""
        : `(pnpm exec opennextjs-cloudflare build > ${BUILD_LOG} 2>&1 || (cat ${BUILD_LOG} >&2 && exit 1))`,
      `pnpm exec opennextjs-cloudflare preview --port ${PORT} --local-protocol https --var ADMIN_USER_IDS:${ADMIN_ID} > ${SERVER_LOG} 2>&1`,
    ]
      .filter(Boolean)
      .join(" && "),
    url: `https://localhost:${PORT}/api/health`,
    ignoreHTTPSErrors: true,
    // Never reuse a running server: it could be another worktree's build. scripts/e2e.sh gives
    // each worktree its own port and takes the lock, so a server already on the port is an error.
    reuseExistingServer: false,
    timeout: 300_000,
  },
});

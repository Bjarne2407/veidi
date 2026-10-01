# 35 no-db-secret

Wave 7 · depends on 28 · lane `server` · branch `pr/35-no-db-secret` · coder `sonnet`

## Goal

Once plan 19's Hyperdrive client is in, the deployed Worker gets its
database connection from the `HYPERDRIVE` binding and needs no
`DATABASE_URL` secret. This plan prepares the env side for that: with
`DEPLOY_ENV=production`, `DATABASE_URL` may be missing and env parsing
still succeeds. Locally, in tests and in CI nothing changes: without
`DEPLOY_ENV=production` the variable stays required. Asked by Bjarne on
2026-10-01 (blocked.md "19 hosting follow-ups", item 3).

What this plan does not do: the Hyperdrive path exists only on plan 19's
unpushed branch, so `src/server/db/client.ts` still opens its pool with
`env.DATABASE_URL`. **Production still needs the `DATABASE_URL` secret
until plan 19 merges**; plan 19, not this plan, removes that need and
covers what happens when a request has neither a binding nor a URL.

## Owns

- `src/server/env.ts` (the `DATABASE_URL` rule only) and
  `src/server/env.test.ts`.
- Test-only, and only if `pnpm typecheck` asks for a guard after the env
  change: `src/test/migrate.ts` and the integration tests that pass
  `env.DATABASE_URL` to `pg`: `src/server/events.int.test.ts`,
  `src/server/retention.int.test.ts`,
  `src/server/retention-banned.int.test.ts`,
  `src/server/retention-job.int.test.ts`,
  `src/server/retention-last-seen.int.test.ts`,
  `src/server/retention-prune.int.test.ts`,
  `src/server/retention-race.int.test.ts`,
  `src/server/retention-warning.int.test.ts`,
  `src/server/retention-warning-failures.int.test.ts`. A guard there
  throws a readable error when the URL is missing; it changes no test's
  behavior.
- Off limits: `src/server/db/client.ts` (plan 30 is open on it, and plan
  19 rewrites it; not one line here), `drizzle.config.ts` and
  `scripts/dev-db.sh` (they read the variable themselves and keep
  needing it), `wrangler.jsonc` and every hosting file (plan 19),
  `src/contracts/**`, `package.json`, the lockfile. Other open plans own:
  30 `src/client/auth-client.ts`, `src/client/sync.ts`,
  `src/client/use-progress.ts`, `src/app/_learner/learner.tsx`,
  `src/app/session/session-entry.tsx`; 31 `package.json`, the lockfile,
  `.gitignore`, `src/instrumentation-client.ts`,
  `e2e/csp-console.test.ts`; 32 `src/server/auth/**`,
  `src/app/invite/**`, `scripts/content/validate.ts`, the admin lint
  rule; 33 `src/app/privacy/**`; 34 `src/client/queue.ts`,
  `src/app/settings/settings-entry.tsx`; C9 `content/**`,
  `public/audio/**`, `src/generated/content.ts`,
  `scripts/content/check.ts`.

## Read first

- `src/server/env.ts`, `src/server/env.test.ts`,
  `src/server/db/client.ts` (read only), `src/test/migrate.ts`.
- `docs/decisions.md` E7 (Zod at every boundary) and blocked.md
  "19 hosting follow-ups" and "28 security-audit deploy-preconditions".

## Steps

1. Env rule: `DATABASE_URL` stays a `postgres://` or `postgresql://` URL
   when present; when absent, a `superRefine` issue `required unless
   DEPLOY_ENV=production` is raised for `DEPLOY_ENV=local` (the default),
   and nothing is raised for production. The message lists the variable
   like every other missing one → verify: new tests in `env.test.ts`,
   each red on main's `env.ts` and green after (show both runs):
   production without `DATABASE_URL` parses; production with a non-postgres
   URL still throws; local (and `DEPLOY_ENV` unset) without `DATABASE_URL`
   throws with `DATABASE_URL` in the message; the existing tests stay
   green unchanged.
2. Types: run `pnpm typecheck`. `pg`'s `connectionString` accepts
   `string | undefined`, so `client.ts` and the integration tests are
   expected to compile unchanged. Only if a file in Owns fails, add a
   guard there (throw `DATABASE_URL is not set` before the `Pool`) →
   verify: `pnpm typecheck` green with `git diff --stat` showing no
   change to `src/server/db/client.ts`; `pnpm test:int` green on this
   worktree's database.
3. Gates → verify: `bash scripts/ci-local.sh` green, CI and e2e green.
   The PR body states that production still needs the `DATABASE_URL`
   secret until plan 19 merges, and that a request with no connection
   string at all is plan 19's to test.

## Done when

- Production env parses without `DATABASE_URL`; local, tests and CI
  still require it, proven by tests that fail on main.
- `src/server/db/client.ts` is untouched.
- CI and e2e green; the review has no blocking findings.

## Commits

`fix(server): DATABASE_URL is optional in production` ·
`test(server): guard integration tests without a database url` (only if
step 2 needs it).

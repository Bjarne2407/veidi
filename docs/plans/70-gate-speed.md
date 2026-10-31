# 70 gate-speed

Wave 20 · depends on 66, 67, 68, 69 merged (it changes the gate under them) · lane `harness` · branch `pr/70-gate-speed` · coder `sonnet`

## Goal

Bjarne's decision of 2026-10-31 (blocked.md "review-2026-10-31" B7): the
local gate stops building the app three times.

Today `scripts/local-gate.sh` runs `scripts/ci-local.sh`, which runs
`pnpm build` (`next build`) and then `pnpm build:worker`
(`opennextjs-cloudflare build`, which runs `next build` again), and then
`scripts/e2e.sh`, whose Playwright `webServer` (`playwright.config.ts`)
runs `opennextjs-cloudflare build` a third time. A full gate takes about
10 minutes; the builds are a large part of it.

The fix:

1. `ci-local.sh` builds once: drop the separate `pnpm build` step if
   `build:worker` covers every check it gave (type errors in pages, the
   prerender), or keep `next build` and run OpenNext with
   `--skipNextBuild` (check the flag in
   `node_modules/@opennextjs/cloudflare`'s CLI help first).
2. The e2e server reuses the `.open-next` output ci-local just built when
   it was built from the same `HEAD` and the same env, and builds only
   otherwise. The e2e build bundles `.env.local` and sets the e2e port and
   admin id at preview time; prove the reused build is equivalent (same
   env inputs) or keep the build in e2e and say why in the PR body.

The hosted `ci` and `e2e` workflows (`.github/workflows/`) must keep
checking the same things; change them only to match a renamed script
step.

Not part of this plan: the eslint heap (plan 63), the flaky tests, which
steps run per change class.

## Owns

- `scripts/ci-local.sh`, `scripts/local-gate.sh`, `scripts/e2e.sh` and
  their tests (`scripts/*.test.ts`).
- `playwright.config.ts` (the `webServer` command only).
- `package.json` `scripts` entries only.
- `.github/workflows/*.yml` only to match a renamed step.
- Off limits: `src/**`, `e2e/**` tests, `content/**`, everything else.

## Read first

- `docs/plans/39-ci-local-gate.md`, `docs/plans/63-ci-lint-memory.md`.
- `scripts/ci-local.sh`, `scripts/local-gate.sh`, `scripts/e2e.sh`,
  `playwright.config.ts`, `.github/workflows/ci.yml` and `e2e.yml`.

## Steps

1. One build in ci-local. → verify: `bash scripts/ci-local.sh` green;
   `next build` runs once in its output (count "Creating an optimized
   production build"); the build still fails on a deliberate type error
   in a page (try it locally, don't commit it).

2. e2e reuses the build. → verify: `bash scripts/local-gate.sh` on a
   pushed head: green, with the OpenNext build once in the whole log; a
   second `bash scripts/e2e.sh` right after a changed commit rebuilds.

3. Time. → verify: the PR body has `local-gate.sh` wall clock on main
   before and on the branch after, same machine, nothing else running.

## Commits

1. `perf(harness): ci-local builds the app once`
2. `perf(harness): e2e reuses the build of the same commit`

## Done when

Every verify above holds, `pnpm lint` and `pnpm test` (the script tests)
are clean, and the head commit carries `local-gate`.

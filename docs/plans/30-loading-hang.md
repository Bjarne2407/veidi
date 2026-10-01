# 30 loading-hang

Wave 6 · depends on 18 · lane `server` + `client` · branch `pr/30-loading-hang` · coder `opus`

## Goal

Find out why a learner page sometimes stays on its Loading skeleton for
good, and fix it if the cause is clear. Twice in about 50 local e2e runs
it happened (once `/session` on WebKit, once `/` on Chromium), both right
after a navigation while an events POST was in flight; the preview's log
showed the page's `GET /` but no `GET /api/auth/get-session` after it
(blocked.md "18 e2e · 2026-10-01 07:10"). Decided by Bjarne on
2026-10-01: investigate now, don't wait for a CI trace.

## Owns

- `docs/audits/2026-10-01-loading-hang.md` (what was found).
- `e2e/loading-hang.test.ts` (new, the regression test). No other file
  in `e2e/`, and not `playwright.config.ts`: the repeat count and the
  trace are command-line flags.
- Fix candidates, with the tests beside them, and only the ones the
  trace points to: `src/server/db/client.ts`,
  `src/client/auth-client.ts`, `src/client/sync.ts`,
  `src/client/use-progress.ts`, `src/app/_learner/learner.tsx`,
  `src/app/session/session-entry.tsx`.
- Off limits: `src/contracts/**`, `package.json`, the lockfile,
  `wrangler.jsonc`, `open-next.config.ts` (the production driver is plan
  19's choice). A cause in any other file is an `/escalate`.

While this plan is open, plan 28 leaves `src/server/db/client.ts` alone
(its own rule for files an open plan owns).

## Read first

- blocked.md "18 e2e · 2026-10-01 07:10" and "14 workers db connection".
- `docs/plans/20-workers-db.md` and `src/server/db/client.ts` (the
  per-request connection, the first suspect: a request cancelled by a
  navigation while it holds the connection).
- `e2e/offline.test.ts`, `playwright.config.ts`.
- `node_modules/@opennextjs/cloudflare` docs on request scope and
  `getCloudflareContext`, as plan 20 did.

## Steps

1. Reproduce: `pnpm exec playwright test e2e/offline.test.ts
   --repeat-each 100 --trace on` (both projects), then the same for a
   new `e2e/loading-hang.test.ts` that navigates while an events POST is
   in flight (answer a card, go to `/` and to `/session` before the POST
   settles). A run proves the overlap only with a POST that left the
   browser: `page.waitForRequest` on `/api/events` with no route on it,
   then the navigation, then a check that the POST finished or failed
   after the navigation started. No `page.route` on `/api/events` here: a
   held route keeps the request in the browser (or sends it from Node),
   so it never reaches the Worker's per-request connection; a held route
   is allowed only on the "client never sent get-session" branch of step
   2. A run without the proof counts as unproven, not clean → verify: a
   run stuck on the skeleton with its trace kept in
   `.claude/review-assets/30-loading-hang/`, or the counts per project
   and test in the report (runs, proven overlaps, clean runs), with at
   least 50 proven overlaps per project.
2. Read the trace → verify: the report says whether
   `GET /api/auth/get-session` was sent and never answered (server) or
   never sent (client), with the trace's network lines and the preview's
   log for the same seconds.
3. Pin the cause in a small test below the browser (an int test beside
   `client.ts` that cancels a request while it holds the connection and
   then makes the next one, or a client test for the code that never
   sent the request) → verify: the test fails on main's code.
4. Fix it with the smallest change in the file the test names. No new
   dependency; plan 19 still picks the production driver; the learner
   sees no new text → verify: the step 3 test passes,
   `pnpm test` and `pnpm test:int` green.
5. Proof: step 1's two commands again with the same repeat count →
   verify: no run hangs, at least 50 proven overlaps per project; the counts before and after (runs, proven overlaps, clean
   runs per project) are in the report;
   `bash scripts/ci-local.sh` green.

If step 1 shows no hang in 100 repeats per project and test (with at
least 50 proven overlaps per project), or step 2
doesn't point to one cause, stop after the report: no speculative fix.
Write what was tried and `/escalate` with the options. The same holds
when the fix would need a dependency, a contract change, or new screen
text such as a retry message (a copy question).

## Done when

- The report names the cause with the trace, or says plainly that the
  hang wasn't reproduced and what was tried.
- If a cause was found: the fix is in, its test fails without it, and
  the repeated e2e runs show no hang.
- CI green; the four-lens review has no blocking findings.

## Commits

`docs(server): loading hang findings` · `test(test): navigation during an
events post` · `fix(<server or client>): <the cause>` (if found).

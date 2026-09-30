# 20 workers-db

Wave 6 · depends on nothing · lane `server` · branch `pr/20-workers-db` · coder `opus`

## Goal

The app works in the OpenNext Workers preview: a guest gets in and runs a
session. Today `src/server/db/client.ts` keeps one module-level `pg` Pool,
which Workers can't reuse across requests, so every other request fails
(blocked.md "14 workers db connection"). Plan 19 still picks the
production driver; this plan only makes the current driver correct on
Workers, with no new dependency.

## Owns

`src/server/db/client.ts`, `next.config.ts` (the pg tracing include only),
`open-next.config.ts`, their tests. Callers of `db` elsewhere only if the
export's shape must change; then change nothing else in those files.

## Read first

- `docs/architecture.md` (Workers limits, DB driver).
- blocked.md "14 workers db connection", plan 14's "Done when".
- `node_modules/@opennextjs/cloudflare` docs on database connections and
  `getCloudflareContext`; `node_modules/next/dist/docs/` for request scope.

## Steps

1. Reproduce: `pnpm preview` (builds the Worker, then serves it), Start as a guest with
   an invite (`insert into invite …` in the worktree's database, then
   `/invite/<code>`) → verify: the failure shows (paste the error).
2. Open the connection per request (a `pg` Client or a Pool with
   `max: 1` created inside the request scope and closed after it), behind
   the same `db` export so callers don't change. Transactions (guest
   merge, invite consume) must keep one connection for their duration →
   verify: `pnpm test:int` green, including an integration test that runs
   the guest merge and an invite consume through the per-request client
   and both commit. The real proof is step 3 (Node reuses a pool fine).
3. Preview proof → verify: in `pnpm preview`, a guest gets in through an
   invite, finishes a 5-minute session, the events are in Postgres, and
   the email-code save works (code from the preview's log). Paste the
   commands and the event count.

## Done when

- The preview runs a full guest session and a save with a code.
- `pnpm build`, `pnpm build:worker`, `pnpm test`, `pnpm test:int` green.
- No new dependency; architecture.md's DB driver line still holds.

## Commits

`fix(server): open the database connection per request` ·
`test(server): per-request connection`.

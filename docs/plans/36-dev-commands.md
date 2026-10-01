# 36 dev-commands

Wave 7 · depends on nothing · lane `tooling` · branch `pr/36-dev-commands` · coder `sonnet`

## Goal

Two short commands for local work, asked by Bjarne in his hosting
session on 2026-10-01 (blocked.md "19 hosting follow-ups", item 5):

- `pnpm dev:up` starts the shared Postgres container, creates and
  migrates this checkout's database, then runs `next dev`.
- `pnpm dev:down` stops the shared Postgres container.

The names are the ones proposed in the hosting session and taken over
in blocked.md "19 hosting follow-ups". If Bjarne renames them in the PR,
the lead renames them.

## Owns

- `package.json`: the two lines `"dev:up"` and `"dev:down"` in
  `scripts`, nothing else. Plan 31 bumps dependencies in the same file;
  whichever merges second rebases and keeps both (a one-line conflict at
  most).
- `scripts/dev-down.sh` (new) and `scripts/dev-down.test.ts` (new,
  vitest collects `scripts/**/*.test.ts`).
- `CLAUDE.md`: two lines in the Commands block, nothing else.
- Off limits: `scripts/dev-db.sh` (reused as is), `docker-compose.yml`
  (plan 37 postgres-18), `.env.local` (only `dev-db.sh` writes it, as
  today), and every file of the other open plans (30, 31 except the two
  script lines, 32, 33, 34, 35, C9).

## Read first

- `scripts/dev-db.sh` (one container for all worktrees, one database per
  worktree, decision B7).
- `docker-compose.yml`, the `db:*` scripts in `package.json`.
- `CLAUDE.md` Commands.

## Design

- `dev:up` is `bash scripts/dev-db.sh && next dev`. `dev-db.sh` already
  runs `docker compose up -d --wait`, creates `veidi_<worktree>` (or
  `veidi` in the main checkout), writes `DATABASE_URL` and migrates, so
  no new script is needed.
- `dev:down` runs `scripts/dev-down.sh`. The container serves every
  worktree, so stopping it breaks every running lead and test. The
  script lists the worktrees from `git worktree list --porcelain` other
  than the main checkout. If there is at least one, it prints them and
  refuses with exit code 1 unless called with `--force`. With none, or
  with `--force`, it runs `docker compose stop` (stop, never `down -v`:
  the volume and every database stay). `--dry-run` prints what it would
  do and stops nothing. The choice is a refusal, not just a warning,
  because a lead loses its database mid-test otherwise.
- The decision logic (worktree list in, action out) is a small function
  the script calls through `pnpm exec tsx`, or plain bash tested by
  running the script with `--dry-run` from the test. The lead picks one
  and says which in the PR body.

## Steps

1. `dev:up` in `package.json` and its CLAUDE.md line → verify: in the
   lead's own worktree, `pnpm dev:up` prints
   `DATABASE_URL=postgres://veidi:veidi@localhost:54329/veidi_36_dev_commands (migrated)`
   and `next dev` answers `curl -s -o /dev/null -w '%{http_code}'
   http://localhost:<port>/` with 200 on a port that is not 3000
   (`pnpm dev:up -- --port <port>`, or `PORT=<port>`; the lead checks
   which form `next dev` accepts and writes it in the PR body). The main
   checkout's database `veidi` and port 3000 are never used.
2. `scripts/dev-down.sh`, `dev:down` in `package.json` and its CLAUDE.md
   line → verify: `scripts/dev-down.test.ts` covers three cases through
   `--dry-run`: other worktrees exist and no `--force` → exit 1 and the
   worktree paths printed; other worktrees and `--force` → "would stop
   the postgres container"; only the main checkout → "would stop". Run
   `bash scripts/dev-down.sh --dry-run` in the lead's worktree and show
   its output (it lists the running worktrees and stops nothing). The
   container is never stopped during the run: other leads use it.
3. Gates → verify: `bash scripts/ci-local.sh` green; `docker compose ps`
   after the run still shows `veidi-postgres-1` healthy.

## Done when

- `pnpm dev:up` and `pnpm dev:down --dry-run` behave as in steps 1 and
  2, the test is green, CLAUDE.md lists both.
- CI green; the review has no blocking findings.

## Commits

`feat(harness): pnpm dev:up starts the database and next dev` ·
`feat(harness): pnpm dev:down stops the database only when no worktree uses it`
(`harness` is the allowed scope in `commitlint.config.mjs` for tooling).

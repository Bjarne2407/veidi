# 36 dev-commands

Wave 7 · depends on nothing · lane `tooling` · branch `pr/36-dev-commands` · coder `sonnet`

This file lands through a docs PR on its own; the files under Owns are
created by the implementation PR on `pr/36-dev-commands`.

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
- `scripts/dev-down.sh` (new, plain bash, no `.ts` helper) and
  `scripts/dev-down.test.ts` (new; vitest's unit project collects
  `scripts/**/*.test.ts`). No other new file, so `knip.json` needs no
  change.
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
  script counts the **existing** worktrees other than the main checkout
  (the first `worktree` entry of `git worktree list --porcelain`).
  Entries with a `prunable` line (their directory is gone) don't count;
  git prints a reason after the word (`prunable gitdir file points to
  non-existent location`), so the match is on the `prunable` prefix,
  never on the bare word as the whole line. A record starts at a
  `worktree` line and ends at a blank line or at end of input. If at
  least one other worktree exists, it prints their paths and exits 1
  without touching Docker, unless called with `--force`. With none, or
  with `--force`, it runs `docker compose stop` exactly once (stop,
  never `down` or `-v`: the volume and every database stay).
  `--dry-run` prints what it would do and runs no `docker` command, and
  it wins over `--force` in either order (`--dry-run --force` prints
  "would stop", exits 0 and calls nothing). If `docker compose stop`
  fails, the script exits non-zero. An unknown argument (for example
  `--dry-rn`) prints a usage line and exits 2 without calling `docker`.
  It
  keys on existing worktrees, not on live database connections, so
  while any worktree is left (for example `.claude/worktrees/19-hosting`)
  `--force` is the expected way to stop; the refusal message says so.
  This guard goes beyond the command Bjarne asked for; the PR body says
  so, so he can keep or drop it.
- Test seam: when `VEIDI_WORKTREE_PORCELAIN` is set and non-empty, the script reads
  the porcelain list from that variable instead of running
  `git worktree list --porcelain`. The test always sets it to a fixture
  and never reads the real repo's list, so it behaves the same in CI
  (one checkout) and in a lead's worktree (many). No temporary git
  repos (signed commits would hang on 1Password). An input without a
  first `worktree` entry (no main checkout) exits non-zero without
  calling `docker`. When the list comes from the variable, the script
  prints one line saying so, so a leaked export is visible.
- Parsing is line-wise and quoted (`while IFS= read -r line`), no
  `eval`; paths are data, printed with `printf '%s\n'`, never spliced
  into a command string.
- The script must run on macOS's `/bin/bash` 3.2 as well as bash 5 in
  CI: no `mapfile`, no `declare -A`, and no bare expansion of an empty
  array under `set -u` (it aborts with "unbound variable" on 3.2 only).
- The script runs `docker` from `PATH`, so the test runs it with an
  explicit `env` for the child (`PATH: <stubDir>:/usr/bin:/bin` plus the
  fixture variable), where `<stubDir>` holds a stub `docker` that appends
  its arguments to a file. The test never reads `process.env` (banned by
  `no-restricted-properties` in `eslint.config.mjs`), needs no `git` on
  that `PATH`, and the real container is never touched.

## Steps

1. `dev:up` in `package.json` and its CLAUDE.md line → verify: in the
   lead's own worktree, `PORT=<port> pnpm dev:up` with a port that is
   not 3000 prints
   `DATABASE_URL=postgres://veidi:veidi@localhost:54329/veidi_36_dev_commands (migrated)`
   (the local default from `docker-compose.yml`, never a Neon or
   production URL), and `curl -s -o /dev/null -w '%{http_code}'
   http://localhost:<port>/` prints 200. The lead pastes both outputs
   and the command into the PR body and stops that `next dev`
   afterwards. The main checkout's database `veidi` and port 3000 are
   never used.
2. `scripts/dev-down.sh`, `dev:down` in `package.json` and its CLAUDE.md
   line → verify: `pnpm exec vitest run scripts/dev-down.test.ts` green
   with these behavior-named cases, each asserting the exit code, the
   printed paths (not a full-output snapshot) and the stub's recorded
   calls. Fixtures are copied from real `git worktree list --porcelain`
   output: `worktree`, `HEAD` and `branch` (or `detached`) lines, blank
   lines between entries, and `prunable` with git's reason text. At
   least one refusing fixture has a `detached` entry and ends without a
   trailing newline.
   - "refuses and lists the worktrees when another worktree exists":
     fixture with main plus one worktree, no flags → exit 1, the path
     printed, the output contains `--force`, the stub never called.
   - "stops the container once with --force while worktrees exist":
     same fixture, `--force` → exit 0, the stub called exactly once
     with `compose stop`, never with `down` or `-v`.
   - "stops the container when only the main checkout exists": fixture
     with main only, no flags → exit 0, stub called once with
     `compose stop`.
   - "stops with --force when only the main checkout exists" → same as
     above.
   - "ignores prunable worktrees": main plus one entry with
     `prunable gitdir file points to non-existent location`, no
     flags → exit 0, stub called once; and main plus one live and one
     `prunable` worktree, no flags → exit 1, only the live path printed,
     the stub never called.
   - "dry run touches nothing": the refusing fixture and the main-only
     fixture with `--dry-run` → the same exit codes as without it, "would
     stop" printed for main-only, the stub never called; and the
     refusing fixture with `--dry-run --force` and with `--force
     --dry-run` → exit 0, "would stop" printed, the stub never called.
   - "fails when docker compose stop fails": main-only fixture, the stub
     exits non-zero → the script exits non-zero, the stub called once.
   - "rejects an unknown flag": main-only fixture with `--dry-rn` →
     exit 2, the stub never called.
   - "refuses input without a main checkout": a non-empty fixture with
     no `worktree` line → exit non-zero, the stub never called.
   - "treats paths as data": a fixture path with a space,
     `$(touch <tmpdir>/pwned)` and a backtick variant prints unchanged,
     and the marker file does not exist afterwards; the same fixture
     with `--force` → exit 0, the stub recorded exactly `compose stop`,
     and the marker file still does not exist.
   The test fails before the script exists and passes after; the red
   run and the green run go into the PR body. Also run `bash scripts/dev-down.sh --dry-run` in the lead's
   worktree and paste its output into the PR body (it lists the existing worktrees,
   including the lead's own path, stops nothing and exits 1 because other
   worktrees exist). The real container is never stopped during the run:
   other leads use it.
3. Gates → verify: `bash scripts/ci-local.sh` green; `docker compose ps`
   after the run still shows `veidi-postgres-1` healthy. Both outputs go
   into the PR body.

## Done when

- `PORT=<port> pnpm dev:up` and `pnpm dev:down --dry-run` behave as in
  steps 1 and 2 (the dry run in the lead's worktree exits 1 with pnpm's
  ELIFECYCLE line, because other worktrees exist), every case in `scripts/dev-down.test.ts` is green, and
  CLAUDE.md lists both commands.
- CI green; the review has no blocking findings.

## Commits

`feat(harness): pnpm dev:up starts the database and next dev` ·
`feat(harness): pnpm dev:down stops the database only when no other worktree exists`
(`harness` is the allowed scope in `commitlint.config.mjs` for tooling).

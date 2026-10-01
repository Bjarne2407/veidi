# 37 postgres-18

Wave 7 · runs after every other lead of the 2026-10-01 day run has finished (30 to 36, C9); does not wait on 19 or 38 · lane `tooling` · branch `pr/37-postgres-18` · coder `sonnet`

This docs PR lands only the plan. The implementation PR on
`pr/37-postgres-18` changes `docker-compose.yml` and both CI jobs; its
verifies (command output, Bjarne's quoted OK, post-merge steps a to d)
go in that PR's body.

## Goal

Local development and CI run the Postgres major version production runs.
Production is Postgres 18 at Neon behind Hyperdrive (decision A16, on
plan 19's branch); local and CI still use `postgres:17-alpine`. Asked by
Bjarne on 2026-10-01 (blocked.md "19 hosting follow-ups", item 2).

This plan wipes every local database. The new image needs a new volume,
and the container is shared by every worktree (B7), the main checkout's
database included, which Bjarne's `pnpm dev` uses. It starts only when
no lead uses the container, after the orchestrator has told Bjarne and he
has stopped `pnpm dev`. From step 3 on, no other checkout may run
`docker compose up`, `pnpm db:up` or `scripts/dev-db.sh` until that
checkout contains the merge commit: an older compose file still says 17
and would recreate the shared container on the new volume, where 17 fails
to start (initdb aborts on the non-empty directory, and `dev-db.sh` hides
that output). This holds for the main checkout and for every kept
worktree, `.claude/worktrees/19-hosting` included, which this plan does
not wait for.

## Owns

- `docker-compose.yml` (the postgres image tag and the volume mount
  only).
- `.github/workflows/ci.yml` (the two `image: postgres:17-alpine` lines,
  25 and 89, only).
## Off limits

- Everything else, including `scripts/dev-db.sh`,
  `package.json`, `src/**` and the migrations. A change any of them needs
  is an `/escalate`.

## Read first

- `docker-compose.yml`, `scripts/dev-db.sh`, the two `services.postgres`
  blocks in `.github/workflows/ci.yml`.
- The official image notes at https://hub.docker.com/_/postgres: for 18
  and above, `PGDATA` is version specific (`/var/lib/postgresql/18/docker`)
  and the image's `VOLUME` is `/var/lib/postgresql`, not
  `/var/lib/postgresql/data`.

## Steps

1. Preconditions, before any change: `herdr agent list` shows no `lead*`
   agent other than this plan's own (`lead37`); `docker compose ps -a`
   shows the one `veidi-postgres-1` container; `lsof -nP -iTCP:3000
   -sTCP:LISTEN` prints nothing (Bjarne's `pnpm dev` is stopped); and the
   orchestrator has told Bjarne that his local data goes and that his
   hosting session (not a `lead*` agent, so `herdr agent list` does not
   show it) must not run any of the three commands until its checkout has
   the merge → verify: the three command outputs and Bjarne's OK, quoted,
   in the PR body. Without his OK, stop here and `/escalate`.
2. Compose and CI: in `docker-compose.yml` set `image:
   postgres:18-alpine` and change the mount to `postgres-data:/var/lib/postgresql`
   (no `PGDATA` override, so the image's `/var/lib/postgresql/18/docker`
   applies); in `.github/workflows/ci.yml` set both service images to
   `postgres:18-alpine` (CI services have no volume) → verify: `git diff
   --stat main...HEAD -- . ':!docs'` on the implementation branch lists
   only those two files; `grep -n 'image: postgres'
   .github/workflows/ci.yml` prints two lines, both `postgres:18-alpine`;
   `docker compose config` prints the 18 image and the new mount.
3. Recreate: `docker compose down -v` (removes the container and the
   named volume `veidi_postgres-data`), then `docker compose up -d --wait`
   → verify:
   `docker compose exec -T postgres psql -U veidi -d veidi -tAc 'show
   server_version'` starts with `18.`; `docker compose exec -T postgres
   psql -U veidi -d veidi -tAc 'show data_directory'` prints
   `/var/lib/postgresql/18/docker`.
4. This worktree's database back: `bash scripts/dev-db.sh` in this
   plan's worktree only (never from the main checkout or another
   worktree before the merge, see Goal) → verify: it prints
   `(migrated)` once; `docker compose exec -T postgres psql -U veidi -d
   veidi -tAc "select datname from pg_database where datname like
   'veidi%' order by 1"` lists `veidi` (the image's `POSTGRES_DB`, still
   empty) and this worktree's database, nothing else.
5. Tests on 18: `pnpm test:int` and the full e2e suite (`pnpm exec
   playwright test`, which builds the Worker itself, as in CI) in this worktree, then `bash
   scripts/ci-local.sh` → verify: all green, outputs in the PR body; the
   PR's CI shows `postgres:18-alpine` in the service setup log of both
   jobs and is green.
6. After the merge, in this order, the PR body gives Bjarne (or the
   orchestrator, if Bjarne asks it to) the main checkout's steps: (a) `git
   pull --ff-only`, so the main checkout has the 18 compose file; (b)
   `bash scripts/dev-db.sh`, which migrates the main checkout's `veidi`
   database (verify: it prints `(migrated)`, and `docker compose exec -T
   postgres psql -U veidi -d veidi -tAc 'show server_version'` starts
   with `18.`); (c) the invite line from the night report:
   `docker compose exec -T postgres psql -U veidi -d veidi -c "insert into
   invite (code, label) values ('bjarne', 'me')"`, then
   http://localhost:3000/invite/bjarne and a fresh guest (his old local
   progress is gone; production is unaffected; verify: it prints `INSERT
   0 1`, and the link opens the app as a fresh guest); (d) every kept
   worktree, `.claude/worktrees/19-hosting` by name, rebases onto main
   before it runs `docker compose up`, `pnpm db:up` or `dev-db.sh`, then
   runs `bash scripts/dev-db.sh` to get its wiped database back; if an
   old checkout did start 17 on the new volume, `docker compose up -d
   --wait` from a checkout that has the merge brings 18 back → verify:
   (a) to (d) are in the PR body, word for word and in that order.

## Done when

- Local and CI run Postgres 18; the data directory is
  `/var/lib/postgresql/18/docker` on the `veidi_postgres-data` volume.
- `pnpm test:int`, the full e2e suite and `ci-local.sh` are green on 18.
- Bjarne knows his local data is gone and has the post-merge steps
  (pull, `dev-db.sh` in the main checkout, the invite line, the rebase
  of every kept worktree).
- CI green; the four-lens review has no blocking findings.

## Commits

`build(harness): postgres 18 for local and CI` (one commit; `harness` is
the allowed scope in `commitlint.config.mjs` for tooling).

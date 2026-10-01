# 37 postgres-18

Wave 7 · depends on every other open plan being merged · lane `tooling` · branch `pr/37-postgres-18` · coder `sonnet`

## Goal

Local development and CI run the Postgres major version production runs.
Production is Postgres 18 at Neon behind Hyperdrive (decision A16, on
plan 19's branch); local and CI still use `postgres:17-alpine`. Asked by
Bjarne on 2026-10-01 (blocked.md "19 hosting follow-ups", item 2).

This plan wipes every local database. The new image needs a new volume,
and the container is shared by every worktree (B7), the main checkout's
database included, which Bjarne's `pnpm dev` uses. It starts only when
no lead uses the container, after the orchestrator has told Bjarne and he
has stopped `pnpm dev`.

## Owns

- `docker-compose.yml` (the postgres image tag and the volume mount
  only).
- `.github/workflows/ci.yml` (the two `image: postgres:17-alpine` lines,
  25 and 89, only).
- Off limits: everything else, including `scripts/dev-db.sh`,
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
   agent, `docker compose ps` shows the one `veidi-postgres-1` container,
   and the orchestrator has told Bjarne that his local data goes and he
   has stopped `pnpm dev` on port 3000 → verify: the three outputs and
   Bjarne's OK, quoted, in the PR body. Without his OK, stop here and
   `/escalate`.
2. Compose and CI: in `docker-compose.yml` set `image:
   postgres:18-alpine` and change the mount to `postgres-data:/var/lib/postgresql`
   (no `PGDATA` override, so the image's `/var/lib/postgresql/18/docker`
   applies); in `.github/workflows/ci.yml` set both service images to
   `postgres:18-alpine` (CI services have no volume) → verify: `git diff
   --stat` lists only those two files; `docker compose config` prints the
   18 image and the new mount.
3. Recreate: `docker compose down`, then `docker volume rm
   veidi_postgres-data` (the volume's exact name; `docker volume ls` shows
   it before and not after), then `docker compose up -d --wait` → verify:
   `docker compose exec -T postgres psql -U veidi -d veidi -tAc 'show
   server_version'` starts with `18.`; `docker compose exec -T postgres
   psql -U veidi -d veidi -tAc 'show data_directory'` prints
   `/var/lib/postgresql/18/docker`.
4. Databases back: `bash scripts/dev-db.sh` in this plan's worktree and,
   from the main checkout, `bash scripts/dev-db.sh` again (it creates and
   migrates `veidi`) → verify: both print `(migrated)`; `\l` lists
   `veidi` and this worktree's database and nothing older.
5. Tests on 18: `pnpm test:int` and the full e2e suite (`pnpm build &&
   pnpm exec playwright test`) in this worktree, then `bash
   scripts/ci-local.sh` → verify: all green, outputs in the PR body; the
   PR's CI shows `postgres:18-alpine` in the service setup log and is
   green.
6. Bjarne's invite again: the PR body gives him the line from the night
   report to run in the main checkout after the merge:
   `docker compose exec -T postgres psql -U veidi -d veidi -c "insert into
   invite (code, label) values ('bjarne', 'me')"`, then
   http://localhost:3000/invite/bjarne and a fresh guest (his old local
   progress is gone; production is unaffected) → verify: the line is in
   the PR body, word for word.

## Done when

- Local and CI run Postgres 18; the data directory is
  `/var/lib/postgresql/18/docker` on the `veidi_postgres-data` volume.
- `pnpm test:int`, the full e2e suite and `ci-local.sh` are green on 18.
- Bjarne knows his local data is gone and has the invite line.
- CI green; the four-lens review has no blocking findings.

## Commits

`build(harness): postgres 18 for local and CI` (one commit; `harness` is
the allowed scope in `commitlint.config.mjs` for tooling).

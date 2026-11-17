# Veidi

A free web app that teaches Estonian A1–A2 to English speakers in a few
minutes a day. Next.js 16 on Cloudflare Workers, Postgres via Drizzle,
Better Auth. Progress is an append-only event log replayed on the client.

## Layout

- `src/app` routes only · `src/app/api` Route Handlers (no Server Actions)
- `src/contracts` shared Zod schemas and types, **frozen**
- `src/domain` pure TS: srs, reducer, planner, stats. No I/O, no clock, no randomness
- `src/server` db, auth, mail, env · `src/client` IndexedDB, sync, sound
- `src/components` UI · `src/generated` build output, never edit
- `content/` unit JSON · `scripts/` tools · `docs/` everything that isn't code

Import boundaries, style and size limits are enforced by `eslint.config.mjs`;
path-scoped rules are in `.claude/rules/`.

## Commands

```
pnpm dev                 # needs .env.local: run scripts/dev-db.sh first
pnpm dev:up              # starts Postgres, migrates this checkout's database, runs next dev
pnpm dev:down            # stops Postgres; refuses while other worktrees exist (--force, --dry-run)
bash scripts/env-check.sh        # which .env.local keys are set, names only; never read .env files
pnpm typecheck | lint | format | test | test:int | test:cov | knip
pnpm db:generate --name <what>   # after changing src/server/db/schema.ts
pnpm build && pnpm preview       # OpenNext Workers preview, not only next dev
bash scripts/local-gate.sh       # the merge gate: full local run, writes the local-gate status on the pushed head
bash scripts/e2e.sh [args]       # Playwright, one run at a time on the machine, per-worktree port
scripts/merge-when-green.sh <pr> # the only way a PR is merged; from the main checkout, never a worktree
scripts/release.sh [commit]      # the only way production moves (A16)
```

## Non-negotiables

- Work from your plan file in `docs/plans/`. Touch only the paths it owns.
- Never change `src/contracts/`, add a dependency, or decide a product,
  copy, legal or design question. `/escalate` it (it appends to the main
  checkout's `docs/plans/blocked.md`, never your worktree's) and stop.
- Decisions live in `docs/decisions.md`; never silently contradict a row.
- Every step has a verify. Show its output; "should work" is not evidence.
- Conventional commits, scope from `commitlint.config.mjs`. Never
  `--no-verify`, never push to `main`.
- herdr: always pass an explicit workspace (`--workspace <id>`, the one
  `herdr workspace list` labels `veidi`), never the focused one.
- Next.js 16 changed APIs: read `node_modules/next/dist/docs/` before
  writing Next code, not what you remember.

## Where things are

- Plans, graph and worker rules: `docs/plans/README.md`
- Engineering standards (history; the lint config is the source of truth): `docs/standards.md`
- Look and components: `docs/design/spec.md`, `docs/design/mockups/round-5.html`

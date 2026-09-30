# 99 dry run

Foundation check · depends on 00 · lane `server` · branch `pr/99-dry-run` · coder `sonnet`

## Goal

Prove the full loop once before the overnight run: orchestrator → plan
lead in a herdr tab → coder subagent → PR → four-lens review →
merge-when-green → cleanup. The code is deliberately tiny: a public
`GET /api/health` that says the app is up.

## Owns

`src/app/api/health/route.ts`, `src/app/api/health/route.test.ts`.

## Read first

- `CLAUDE.md`, `.claude/rules/api.md`, `.claude/rules/tests.md`.
- `eslint.config.mjs` (`PUBLIC_ROUTES`: the health route is on the public
  allowlist, so it needs no session guard).

## Steps

1. `GET /api/health` returns `200` with `{ status: "ok" }` as JSON and
   `Cache-Control: no-store` → verify: `route.test.ts` calls the handler
   directly and checks status, body and header; `pnpm test` passes.
2. Route config: `export const dynamic = "force-dynamic"` so the response
   is never prerendered → verify: `pnpm build` lists `/api/health` as a
   dynamic route (ƒ), not static (○).

## Commits

`feat(app): health route` · `feat(app): never prerender the health route`.
Two commits (the 3–8 rule doesn't apply to the dry run).

## Done when

- The PR merged through `scripts/merge-when-green.sh` with the four
  review lenses posted as comments.
- The worktree `.claude/worktrees/99-dry-run` and its database are removed.
- `docs/plans/status.md` has the log lines for start, PR, review, merge.

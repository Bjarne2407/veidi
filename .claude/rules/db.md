---
paths:
  - "src/server/db/**"
  - "drizzle/**"
  - "drizzle.config.ts"
---

# Database rules

- `src/server/db/schema.ts` is owned by plan 00. A plan that needs a schema
  change escalates (`docs/plans/blocked.md`); the orchestrator lands it.
- After a schema change: `pnpm db:generate --name <what-changed>`, commit
  the migration. `pnpm db:drift` fails when they disagree.
- Never edit files in `drizzle/` by hand, never rewrite an applied migration.
- Better Auth tables come from `npx auth@latest generate`; regenerate
  rather than hand-edit when its plugins change.
- Events are append-only. No update or delete on `event` except the user
  cascade and the guest merge in plan 08.
- Local database per worktree: `scripts/dev-db.sh`.

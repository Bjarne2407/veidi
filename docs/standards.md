# Standards

Decided with Bjarne on 2026-09-30 (register: `docs/decisions.md`, E1–E11).
The foundation session (00) turns this file into `CLAUDE.md`, `.claude/rules/*.md`, the ESLint config and the CI
gates. After that, the rules and lint config are the source of truth and
this file is history.

A rule a linter checks beats a rule someone has to remember. Where a rule
can't be checked, the review lens named in the last column catches it.

## Project

| # | Decision |
|---|---|
| D1 | GitHub repo was private while it was built and is **public from December 2026** under MIT (E1). EKI lists stay out of git anyway (`content/_internal/`, gitignored): the database right is about copying, not publishing |
| D2 | **Layered `src/`**: `app` routes only · `contracts` shared Zod schemas and types · `domain` pure TS · `server` db, auth, mail, env · `client` IndexedDB, sync, sound · `components` UI · `content/` unit JSON · `scripts/` tools · `docs/plans/` one file per PR |
| D5 | **Import boundaries**, lint-enforced: `domain` → `contracts` only · `components` never import `server` · `app/api` → `server`, `contracts` · `client` → `domain`, `contracts` |
| D3 | **ESLint (flat config) + Prettier** |
| D4 | **TypeScript at maximum**: `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`. No `any`, no `as` casts outside tests and Zod boundaries, no non-null `!` |
| D6 | **Tests**: Vitest for domain and route handlers (handlers against Docker Postgres, one database per worktree), Playwright + axe on iPhone and Pixel viewports from plan 18. Coverage floor 90% lines and branches on `src/domain` only |
| D7 | **Errors**: Zod at every boundary (request, env, content, IndexedDB read). Domain throws only on broken invariants. Route handlers return `{ error: code }` with a status from one helper |
| D9 | **Review**: four lenses (correctness, security, tests, design for UI PRs), each a fresh `claude -p` session that sees only the diff and the plan file. Findings are `blocking` or `note`. At most 2 fix rounds (a third per E9), then `docs/plans/blocked.md` |
| D10 | **Git**: branch `pr/NN-slug`, worktree `.claude/worktrees/NN-slug`, squash merge, PR title is the conventional commit. Scopes: `domain`, `server`, `client`, `ui`, `app`, `content`, `harness`, `test` |
| D11 | **Runtime**: Node 24 LTS in `.nvmrc` and `engines`, pnpm pinned via `packageManager`, CI uses the same |
| — | **Orchestrator**: 4 workers at most, auto-merge on green, critical path first |

## Style guide (D8)

| Rule | Why | Enforced by |
|---|---|---|
| Named exports only, except defaults Next requires (`page`, `layout`, `not-found`, route config) | Grep-able, renames can't drift | `import/no-default-export`, override for `src/app/**` |
| No barrel files | Circular imports, slower builds, blurry ownership between plans | ESLint + knip |
| Files kebab-case (`word-tile.tsx`), components PascalCase, one exported component per file | Predictable paths for plan ownership | `unicorn/filename-case` + review |
| Size: warn over 300 lines, error over 400; functions over 60 lines and complexity over 12 warn | Small units review and test better; agents grow files instead of splitting | `max-lines`, `max-lines-per-function`, `complexity` |
| Types come from Zod (`z.infer`), never written twice. Unions and `as const`, no `enum`. `satisfies` for config objects | One source of truth between client and server | `no-restricted-syntax` + review |
| Units in names: `durationMs`, `intervalDays`, `atMs` | The old code mixes ms and days; replay would hide such bugs | review (correctness) |
| Booleans read as questions (`isDue`, `hasAudio`); handler props `onX`, handlers inside `handleX` | Readable call sites | review |
| Server Components by default, `"use client"` only on the leaf that needs it, no `useEffect` for derivable state | Less JS on phones, fewer render bugs | `react-hooks` lint + review |
| Tailwind through design tokens only, no arbitrary colours (`text-[#…]`), `cn()` for conditional classes | Design tokens stay authoritative | custom ESLint rule |
| `@/` imports, sorted automatically | No diff noise | `simple-import-sort` (autofix in the edit hook) |
| Comments say why. No commented-out code. `TODO` names a plan: `TODO(09): …` | Agents over-comment and orphan TODOs | `no-warning-comments` pattern + review |
| No empty or swallowed `catch`: rethrow, or log with a reason and handle | Silent sync failures lose answers | `no-empty` + custom rule |
| Tests next to the code (`x.test.ts`), named as behaviour ("counts a lapse only from review state"). No snapshots except the golden planner session | Tests read as a spec; snapshots rot | review (tests) |

## Custom lint rules

- No `"use server"` anywhere (decision A7: no Server Actions).
- No `process.env` outside `src/server/env.ts` (and `NEXT_PUBLIC_*` in
  `src/client/env.ts`).
- No `Date.now()`, `new Date()` without an argument, or `Math.random()` in
  `src/domain` (time and randomness come in as arguments).
- Every `app/api/**/route.ts` handler calls `requireSession()` or
  `requireAdmin()`, or is on an explicit public allowlist.
- No `fetch` to third-party hosts from `src/components` and `src/app`
  pages (no third-party requests, `docs/legal.md`).
- No arbitrary colour values in Tailwind classes.

## Product rules decided with the standards

- **Tiles ↔ typing** (per card, derived in the reducer): a new card starts
  on tiles; 1 correct tile answer → typing; 2 wrong typed answers in a
  row → back to tiles (a typo doesn't count as wrong and doesn't reset);
  from a fallback, 1 correct tile answer → typing again. Cloze and
  dictation cards follow the same rule. FSRS rating for tile answers:
  correct = Good while the card is new, Hard after a fallback; wrong =
  Again. Thresholds are named constants. Every tile build mixes in 2–3
  wrong tiles from other phrases of the same lesson (P15).
- **Typed modes** (P15): learning cards use the gap fill when the item has
  one; review cards rotate gap fill ~40%, whole phrase ~35%, dictation ~25%,
  picked deterministically from the card and its review count.
- **Data export ships in the beta**: `GET /api/export` returns everything held
  about the user as JSON (account, events, settings, reports, invite and
  sessions, L11); the Settings row "Download my data" uses it.

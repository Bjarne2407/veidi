# 00 foundation

Phase 1, done together with Bjarne in a fresh session on Wed 30 Sep,
before the overnight run. Everything the overnight run needs to work
without asking: the repo, the scaffold, the contracts, the gates and the
harness. Everything runs locally; hosting comes later in 19. Ends with a
dry run of one PR through the full loop.

Small PRs straight to `main` in the order below. No worktrees yet.

## Read first

- `docs/README.md`, then `docs/product.md`, `docs/architecture.md`,
  `docs/decisions.md`.
- `docs/standards.md` (every decision this plan implements).
- `docs/plans/README.md` (graph, worker rules).
- `docs/design/spec.md` (tokens the contracts and kit will need).

## Steps

1. Repo → verify: the local repo already exists on `main` with `origin`
   = `git@github.com-privat:Bjarne2407/veidi.git` (private, empty on
   GitHub). Add `.gitignore` (incl. `.env*`, `content/_internal/`,
   `.claude/settings.local.json`), commit `docs/` as the first commit,
   push, squash-only merges with `gh` as Bjarne2407. Branch protection
   needs GitHub Pro on a private repo; until then the orchestrator
   enforces green-before-merge (decision B5).
2. Scaffold Next.js 16 (≥16.3.7), TypeScript, Tailwind, pnpm, Node 24 →
   verify: `pnpm build` passes; `pnpm dev` serves a blank page.
3. Install every dependency the graph needs in one commit: better-auth,
   drizzle-orm, drizzle-kit, @neondatabase/serverless, pg, zod, ts-fsrs,
   uuid (v7), idb, shadcn/ui base + Recharts, @opennextjs/cloudflare,
   wrangler, vitest, @vitest/coverage-v8, @testing-library/react, jsdom,
   @playwright/test, @axe-core/playwright, eslint + plugins (boundaries,
   import, unicorn, react-hooks, simple-import-sort), prettier, lefthook,
   @commitlint/cli, knip, gitleaks (binary in CI), fake-indexeddb, tsx →
   verify: `pnpm install` clean, `pnpm build` still passes.
4. Contracts in `src/contracts/`, frozen after this plan → verify:
   `pnpm typecheck` passes and each file has a round-trip test.
   - `events.ts`: Zod discriminated union over `kind` (`answer`, `sound`,
     `dialogue`, `lesson`, `time`), `id` UUIDv7, `at` ms, `ref`, `data`.
     Answer data: `mode` (`tiles | produce | cloze | dictate`), `result`,
     `rating`, `ms`, `answer?`.
   - `content.ts`: unit, lesson, item, sound pair, dialogue, tags, matching
     the old `lessons/unit-NN.json` plus `removed?: true` on items.
   - `activity.ts`: the planner's output, `card | lesson | dialogue |
     sound`, as in `model.mjs` `planNext`.
   - `progress.ts`: `ProgressState` (cards, tags, days, speed, lessons,
     dialogues) and `CardState`, including `inputMode: "tiles" | "typing"`,
     `tileCorrect` and `typedWrongStreak` for the tiles rule in
     `docs/standards.md`.
   - `api.ts`: request and response bodies for `/api/events`,
     `/api/settings`, `/api/reports`, `/api/export`, `/api/account`,
     admin routes.
   - `src/domain/srs.ts` interface only (types plus signatures that throw
     "not implemented"), so 05 and the UI can code against it.
5. DB schema in `src/server/db/schema.ts`: Better Auth tables, `event`,
   `user_settings`, `report`, `app_settings`, `invite`, `user.invite_code`;
   first migration; `docker-compose.yml` with Postgres 17 →
   verify: `pnpm db:migrate` against Docker creates every table;
   `drizzle-kit check` clean.
6. Env: `src/server/env.ts` validates with Zod, `.env.example` lists every
   key, and mail falls back to console logging without a Brevo key →
   verify: build fails with a readable message when a required key is
   missing; runs locally with only `DATABASE_URL` and `BETTER_AUTH_SECRET`.
7. Quality gates (table below), ESLint config from `docs/standards.md` with the
   custom rules → verify: each gate and each custom rule fails on a
   planted violation and passes after removing it.
8. CI in GitHub Actions → verify: a PR runs every gate with Postgres as a
   service; a red PR is refused by the orchestrator's merge step (B5).
9. Claude Code harness (below) → verify: each hook fires on a planted
   case; each skill runs once by hand.
10. Dry run: `docs/plans/99-dry-run.md` (a `GET /api/health` route with a test)
    goes through orchestrator → worker → review → merge while Bjarne
    watches → verify: merged PR with review comments, worktree removed,
    orchestrator log line, nothing touched by hand.

## Gates

| Gate | Pre-commit (lefthook, staged files) | CI |
|---|---|---|
| Prettier | yes | yes |
| ESLint incl. custom rules | yes | yes |
| `tsc --noEmit` | yes | yes |
| Vitest unit | related tests only | all, with the domain coverage floor |
| Vitest integration (Postgres) | no | yes |
| commitlint | commit-msg hook | PR title |
| gitleaks | yes | yes |
| knip | no | yes |
| `pnpm content:check` | when `content/` changes | yes |
| `drizzle-kit check` + migration drift | when the schema changes | yes |
| `next build` + OpenNext build | no | yes |
| Playwright + axe | no | from 18 on |

## Harness

- `CLAUDE.md`: short. Product in three lines, layout, commands, the
  non-negotiables, where plans live. Points to rules, doesn't repeat them.
- `.claude/rules/*.md`, path-scoped: `domain.md`, `api.md`, `ui.md`,
  `db.md`, `content.md`, `tests.md`, built from `docs/standards.md`.
- `.claude/settings.json`: auto-mode allowlist (pnpm scripts, git inside
  the worktree, `gh pr`/`gh run`, herdr, docker compose), deny list
  (reading `.env*`, `git push` to `main`, `--no-verify`, `git reset --hard`
  on `main`, lockfile edits outside `pnpm install`, `rm -rf` outside the
  worktree, anything under `docs/design/`).
- Hooks: PostToolUse on Edit/Write runs Prettier + ESLint `--fix` on that
  file and feeds remaining errors back. Stop blocks a worker while
  `pnpm typecheck` or related tests fail. PreToolUse rejects writes to
  paths another open plan owns. SessionStart in a worktree prints its plan
  file.
- Models (decision B3): the main orchestrator and every plan lead run on
  Opus; plan leads hand each commit-sized step to a coder subagent on
  the model named in the plan header (`coder sonnet` or `coder opus`);
  reviewers run on Opus in fresh `claude -p --model opus` sessions.
- Skills: `orchestrate` (main orchestrator: the graph, 4 plan leads in
  herdr panes, merge order, rebase, `docs/plans/blocked.md`; state in
  `docs/plans/status.md` so a crash or restart resumes; waits out rate
  limits; ends with a morning report in `status.md`), `implement-plan`
  (plan lead: split the plan into steps, delegate each to the coder,
  check every verify line, commit, open the PR), `review-pr` (four fresh
  Opus lenses, posts to the PR), `address-review` (fix rounds),
  `escalate`. Content lane: `content-stage`.
- Agents (`.claude/agents/`): `coder` (Sonnet, edit tools, one step at a
  time) and `coder-opus` (same prompt on Opus); read-only reviewers
  `reviewer-correctness`, `reviewer-security`, `reviewer-tests`,
  `reviewer-design`, all Opus.
- `scripts/dev-db.sh`: one Postgres container, a `veidi_<worktree>`
  database per worktree, URL written to that worktree's `.env.local`.

## Done when

- Every gate runs in CI and pre-commit as in the table.
- The dry run merged without Bjarne touching the keyboard.
- `docs/plans/blocked.md` exists and is empty.
- `docs/plans/kickoff.md` pre-flight list is ticked.

## As built (30 Sep)

Where the result differs from the steps above, and why.

- Merging: branch protection and GitHub auto-merge need Pro on a private
  repo. `scripts/merge-when-green.sh` is the only merge path (B5): `ci`
  green, nothing pending, no `review:blocking` label.
- Tooling on the latest majors that work together: ESLint 10 without
  `eslint-config-next` (its plugins stop at 9), so `@next/eslint-plugin-next`,
  `@eslint-react`, `jsx-a11y-x`, `import-x`; TypeScript 6.0 (typescript-eslint
  doesn't support 7 yet); Drizzle 0.45 (1.0 is beta).
- Postgres on `127.0.0.1:54329`, compose project `veidi` (one container for
  all worktrees); 5432/5433 are taken by other local projects.
- Env: `DEPLOY_ENV=production` (only on the Worker) makes Brevo, auth URL,
  operator, admin and Impressum values required; `next build` is always
  `NODE_ENV=production`, so that can't be the switch.
- Owned by 00 because several plans need them: `src/server/db/client.ts`
  (node-postgres; 19 adds Neon), `src/test/` (migrate, `resetDatabase`),
  minimal `wrangler.jsonc` and `open-next.config.ts` for the CI build.
- Commit scopes also allow `admin` and `legal`, which plans 15–17 use.
- Harness: a Bash guard hook covers the deny-list items a prefix rule can't
  match. Reviewers are read-only with `permissionMode: plan`; command-output
  evidence missing from a diff is a note, not blocking (D9 unchanged, open
  question for Bjarne: let reviewers read the PR description). Only
  `orchestrate` is user-only; the other skills can be invoked by Claude.

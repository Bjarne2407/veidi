# 43 harness-chores

Wave 8 · depends on 39 (merged) · lane `tooling` · branch `pr/43-harness-chores` · coder `sonnet`

This docs PR lands only the plan. The implementation PR on
`pr/43-harness-chores` changes one ignore file, one hook helper with a new
test, the content-stage skill and the name grep where it is written; its
verifies (command output, test output, the fresh session's answers) go in
that PR's body.

## Goal

Four small things the night run of 2026-10-02 tripped over stop costing a
lead time. Decided by Bjarne on 2026-10-02 (blocked.md "orchestrator
morning decisions", item 3d); nothing here is reopened or widened:

1. `pnpm format:check` passes while the morphology venv exists. Prettier
   reads the root ignore files only, not the nested one under
   `scripts/content/morph/`, so it checks the pip packages in
   `scripts/content/morph/.venv` and `scripts/ci-local.sh` fails at its
   first step (night log 02:18: the lead moved the venv aside for every
   run).
2. The content name grep leaves out `content/pipeline/validation.md`. The
   file quotes the grep in its findings (10 lines on main), so the check
   "must be clean" can't be clean any more. The decision says
   "validation.md"; the file's path is `content/pipeline/validation.md`.
3. The ownership hook stops counting an "Off limits" bullet inside a
   plan's Owns section as owned (blocked.md "36 dev-commands package.json
   hook", option C, and "32 mail-cap ownership hook"). Five plan files on
   main still have such a bullet: 28, 30, 31, 35 and 36.
4. The content-stage skill covers C9: its stage and unit arguments, fix
   PRs under the C9 section, the venv, the rerun line and a Finish that
   ends on the local gate. Today it is written for C1 to C8 and the
   orchestrator sends a pointer by hand after the slash command.

The fifth chore of item 3d, the per-worktree e2e port, is plan 39's and is
not touched here.

## Owns

- `.prettierignore` (one new line).
- `.claude/hooks/lib.mjs` (the function that reads a plan's owned paths,
  one helper beside it, and their comment).
- `scripts/owned-patterns.test.ts` (new).
- `.claude/skills/content-stage/SKILL.md`.
- `.claude/rules/content.md` (the bullet with the name grep only).
- `docs/plans/C-content.md` (the last bullet of "Rules for every stage",
  lines 20 to 22, which holds the name grep; nothing else).

## Off limits

- `.claude/hooks/ownership.mjs` and `.claude/hooks/bash-guard.mjs`: read,
  not changed.
- Every plan file other than the one bullet of `docs/plans/C-content.md`.
  The five plans keep their Off limits bullets as they are; the hook
  learns to read them. The sentence in the C9 section that says the skill
  covers C1 to C8 and that updating it is a follow-up (lines 113 to 116)
  stays: it records how C9 was started.
- `content/**`, `docs/content.md` (its grep line names no directory),
  `scripts/content/**`, `eslint.config.mjs` (it already ignores
  `**/.venv/**`), `.gitignore`, `package.json`, `knip.json`,
  `vitest.config.ts`, `tsconfig.json`, `src/**`, `e2e/**`.
- Everything plan 39 owns, in particular
  `.claude/skills/implement-plan/SKILL.md`, `scripts/ci-local.sh`,
  `scripts/local-gate.sh` and `playwright.config.ts`.
- No new dependency. `uv` and Python are already what `check.py` asks for.

## Read first

- blocked.md in the main checkout: "orchestrator morning decisions" (item
  3d), "36 dev-commands package.json hook", "32 mail-cap ownership hook",
  "C7 eslint-venv".
- `.claude/hooks/lib.mjs` (`ownedPatterns`, lines 53 to 81) and
  `.claude/hooks/ownership.mjs`.
- The Owns sections of `docs/plans/28-security-audit.md` (lines 13 to
  38), `30-loading-hang.md` (15 to 31), `31-deps-and-ignore.md` (14 to
  41), `35-no-db-secret.md` (21 to 52) and `36-dev-commands.md` (21 to
  35): the real shapes the hook has to read.
- `.claude/skills/content-stage/SKILL.md`, and
  `.claude/skills/implement-plan/SKILL.md` (Finish, as plan 39 left it).
- `docs/plans/C-content.md`: "Rules for every stage", and from "## C9
  content refactor" to "## Escalate if".
- `scripts/content/morph/check.py` (the header, lines 1 to 37: setup and
  run lines) and `scripts/content/morph/run-fixtures.sh` (lines 1 to 15).
- `content/pipeline/validation.md`, the "### C9" section of Unit 02
  (lines 222 to 250): what a rerun line looks like.
- `docs/plans/runs/2026-10-02-night.md`: search ".venv", "rerun line" and
  "content-stage skill".
- `scripts/dev-down.test.ts`: the style of a test under `scripts/`.

## Rules for this plan

- Files under `.claude/` may be refused to a lead or its coder by the
  session's permission classifier. If an Edit or Write of an owned file
  is refused, the lead does not go around it (no shell edit, no copy
  written elsewhere and moved): it commits and pushes what is green and
  replies `BLOCKED: 43 step <n>: edit of <path> refused`.
- The hook's reader takes a backticked token as a path only when it has
  a slash or a known extension, so it does not see `.prettierignore` as
  owned by this plan. That changes nothing here: the hook only refuses a
  path another open plan claims, and plan 39 names the file as off
  limits under its own heading.
- Probe files of steps 1 and 2 are never committed and are removed
  before the next step. `scripts/local-gate.sh` refuses a tree with an
  untracked file, and the probe of step 1 is gitignored, so `git status`
  does not show it: remove it by path.
- The name grep, wherever this plan writes it, is this one line:

  ```
  grep -ri "bjarne\|german\|saksa\|hamburg" content/ | grep -v '^content/pipeline/validation\.md:'
  ```

  "Clean" means it prints nothing (its exit code is then 1, because the
  last grep selected no line). The second grep drops exactly the lines
  of that one path; `grep --exclude=validation.md` would also skip a
  file of that name anywhere else under `content/`. Checked on this
  machine with both greps a session can meet (`/usr/bin/grep` under
  `bash -c`, and the `ugrep` function of the agent shell): same output.

## Steps

1. Prettier ignores the venv. Append the line `.venv/` to
   `.prettierignore`. It has no leading slash, so it ignores a directory
   of that name at any depth, like the `**/.venv/**` entry of
   `eslint.config.mjs` → verify, in this order: `test ! -e
   scripts/content/morph/.venv` (a fresh worktree has none; if one
   exists, keep it and remove only the probe at the end); `mkdir -p
   scripts/content/morph/.venv && printf '{"a":1,   "b":2}\n' >
   scripts/content/morph/.venv/probe.json`; before the edit `pnpm
   format:check` exits non-zero and names
   `scripts/content/morph/.venv/probe.json`; after the edit it exits 0
   and prints "All matched files use Prettier code style!"; `git diff
   origin/main -- .prettierignore` shows one added line; then `rm -r
   scripts/content/morph/.venv` and `test ! -e
   scripts/content/morph/.venv`. Both outputs go in the PR body.

2. The name grep leaves out the validation file. Replace the command in
   the three places it is written as a stage's check, each time with the
   line under "Rules for this plan", unbroken on one line:
   `.claude/skills/content-stage/SKILL.md` (step 4, line 21),
   `.claude/rules/content.md` (line 16) and `docs/plans/C-content.md`
   (lines 21 to 22; the sentence keeps "must find nothing unintended" and
   says in a few words that `validation.md` quotes the command and is
   left out). The quotes of the old command inside
   `content/pipeline/validation.md` are records and stay → verify:
   - `grep -rnF 'hamburg" content/' .claude/rules .claude/skills
     docs/plans/C-content.md` prints exactly three lines, one per file,
     and each contains `| grep -v '^content/pipeline/validation\.md:'`;
   - in the worktree the new command prints nothing, while the old one
     (`grep -ri "bjarne\|german\|saksa\|hamburg" content/`) prints at
     least 10 lines that all start with `content/pipeline/validation.md:`;
   - with two untracked probes, `printf '{"et":"Ma olen Hamburgist"}\n'
     > content/unit-99.json` and `printf 'Bjarne\n' >
     content/validation.md`, the new command prints exactly two lines,
     `content/unit-99.json:{"et":"Ma olen Hamburgist"}` and
     `content/validation.md:Bjarne` (a name in a unit file is still
     caught, and only the one path is left out); then both probes are
     removed and `git status --porcelain` prints nothing;
   - `pnpm format:check` passes (prettier checks `.claude/**/*.md`;
     `docs/` is in `.prettierignore`).

3. The hook skips Off limits blocks. In `.claude/hooks/lib.mjs`,
   `ownedPatterns` keeps taking the Owns section as today (from the
   heading line `## Owns` to the next line that starts with `## `), then
   drops every Off limits block from that text before anything else
   reads it. The rule, exactly:
   - A block starts at a line that begins with `- ` in column 1 (a
     top-level bullet), or at a non-blank line that follows a blank line
     or the heading. It runs up to, not including, the next line that
     starts a block or the next blank line.
   - A block is dropped when its first line, after an optional leading
     `- `, starts with the words "Off limits" in any letter case,
     followed by a non-word character or the end of the line (`Off
     limits:` and `Off limits, findings …` both count). Continuation
     lines and an indented sub-list belong to the block and go with it.
   - Nothing else changes. A bullet that mentions off limits later in its
     text stays (plan 28's last bullet, which names
     `docs/plans/status.md`), an indented sub-bullet that starts with
     "Off limits" under an owned bullet stays, and a plain paragraph in
     the section still counts as today (plan 30's "While this plan is
     open …"). A separate `## Off limits` heading was never part of the
     section.
   - Both readers use the text without the dropped blocks: the scan for
     backticked tokens and the "their tests" check.
   - The function keeps its signature (a file path in, an array of
     patterns out) and `ownership.mjs` is not changed. The comment above
     the function says in one line what is skipped. `.claude/hooks/**` is
     linted (`CONFIGS` in `eslint.config.mjs`) with warnings as errors:
     the helper keeps `ownedPatterns` under the complexity limit of 12.

   The test, `scripts/owned-patterns.test.ts`, imports `ownedPatterns`
   from `../.claude/hooks/lib.mjs`, writes each fixture text to a file in
   a temp dir and compares the returned array with `toEqual`. The import
   is allowed: the boundaries rule covers `src/**` only, `tsconfig.json`
   has `allowJs`, and vitest collects `scripts/**/*.test.ts` (tried in a
   copy of the configs: `eslint`, `tsc --noEmit` and `vitest` pass, knip
   reports nothing for either file). TypeScript infers the result as
   `(string | undefined)[]` from the plain JS, so the test's helper has
   no return type annotation and no cast.

   → verify: `pnpm exec vitest run --project unit
   scripts/owned-patterns.test.ts` passes with these named cases, each
   fixture a whole small plan with a `## Steps` heading after the last
   section shown:
   - (a) "separate heading": Owns holds `` - `src/domain/srs.ts` (the
     interval only) and `scripts/x/`. `` and `` - `e2e/**/*.test.ts`, run
     with `pnpm`. ``, then `## Off limits` with `package.json` and
     `src/contracts/**` → `["src/domain/srs.ts", "scripts/x/**",
     "e2e/**/*.test.ts"]`.
   - (b) "Off limits bullet with continuation lines" (plan 30's shape):
     an owned bullet `docs/audits/a.md`; then `- Off limits:
     `src/contracts/**`, `package.json`, the lockfile,` continued on two
     indented lines that name `wrangler.jsonc` and `/escalate`; then,
     with no blank line, an owned bullet `e2e/b.test.ts` →
     `["docs/audits/a.md", "e2e/b.test.ts"]`.
   - (c) "comma form with a sub-list" (plan 28's shape): an owned bullet
     `src/server/env.ts`; `- Off limits, findings there become notes:`
     with two indented sub-bullets `src/app/privacy/**` and
     `docker-compose.yml`; then `- Any file an open plan owns is off
     limits too, see `docs/plans/status.md`.` →
     `["src/server/env.ts", "docs/plans/status.md"]`.
   - (d) "a path owned and also named as off limits": `- `package.json`:
     two script lines.` and `- Off limits: `package.json` apart from
     those lines, `scripts/dev-db.sh`.` → `["package.json"]`.
   - (e) "Off limits paragraph": an owned bullet `src/client/sync.ts`; a
     blank line; a two-line paragraph `Off limits: `src/client/queue.ts`
     and` / `` `src/app/settings/**`. ``; a blank line; the paragraph
     `While this plan is open, plan 28 leaves `src/server/db/client.ts`
     alone.` → `["src/client/sync.ts", "src/server/db/client.ts"]`.
   - (f) "their tests": `- `src/domain/srs.ts`, `src/domain/x/` and their
     tests.` → `["src/domain/srs.ts", "src/domain/srs.test.ts",
     "src/domain/srs.int.test.ts", "src/domain/x/**"]`.
   - (g) "their tests only inside an Off limits bullet": `-
     `src/domain/srs.ts`.` and `- Off limits: `src/domain/planner.ts` and
     their tests.` → `["src/domain/srs.ts"]`.
   - (h) a path that does not exist → `[]`.

   Cases (b), (c), (d), (e) and (g) fail against `lib.mjs` as it is on
   main (it returns the Off limits paths too; (d) returns `package.json`
   twice); the lead shows that once by running the test file before the
   fix, output in the PR body. (a) and (f) pass before and after.

   Then the real plans, once, by a throwaway script in the session's
   scratchpad (not committed): `git show
   origin/main:.claude/hooks/lib.mjs` saved beside it as the old
   version; for every `docs/plans/*.md` it prints the patterns the old
   `ownedPatterns` returns and the new one does not, and separately any
   pattern only the new one returns. Expected, and in the PR body:
   nothing new anywhere, and exactly these dropped, each one a token of
   that plan's Off limits bullet and none named in another bullet of the
   same Owns section (the lead checks each against the plan file):
   - 28: `wrangler.jsonc`, `src/contracts/**`, `src/generated/**`,
     `package.json`, `src/app/privacy/**`, `src/app/impressum/**`,
     `/escalate`.
   - 30: `src/contracts/**`, `package.json`, `wrangler.jsonc`,
     `open-next.config.ts`, `/escalate`.
   - 31: `src/server/db/client.ts`, `src/client/auth-client.ts`,
     `src/client/sync.ts`, `src/client/use-progress.ts`,
     `src/app/_learner/learner.tsx`, `src/app/session/session-entry.tsx`,
     `e2e/loading-hang.test.ts`, `src/server/auth/**`,
     `src/app/invite/**`, `scripts/content/validate.ts`,
     `eslint/veidi-plugin.mjs`, `src/app/privacy/**`,
     `src/client/queue.ts`, `src/app/settings/settings-entry.tsx`,
     `content/**`, `public/audio/**`, `src/generated/content.ts`,
     `scripts/content/check.ts`, `src/contracts/**`, `wrangler.jsonc`,
     `open-next.config.ts`, `/escalate`.
   - 35: `src/server/db/client.ts`, `drizzle.config.ts`,
     `scripts/dev-db.sh`, `wrangler.jsonc`, `src/contracts/**`,
     `package.json`, `src/client/auth-client.ts`, `src/client/sync.ts`,
     `src/client/use-progress.ts`, `src/app/_learner/learner.tsx`,
     `src/app/session/session-entry.tsx`,
     `src/instrumentation-client.ts`, `e2e/csp-console.test.ts`,
     `src/server/auth/**`, `src/app/invite/**`,
     `scripts/content/validate.ts`, `src/app/privacy/**`,
     `src/client/queue.ts`, `src/app/settings/settings-entry.tsx`,
     `content/**`, `public/audio/**`, `src/generated/content.ts`,
     `scripts/content/check.ts`.
   - 36: `scripts/dev-db.sh`, `docker-compose.yml`.

   The list was computed on main at e86c999. A plan file merged since
   with an Off limits bullet inside Owns adds lines; the lead checks them
   the same way and lists them. A dropped path that its plan truly owns
   is a wrong rule: stop and `/escalate`, don't adjust the plan file.
   Last: `pnpm lint` and `pnpm typecheck` pass.

4. The content-stage skill learns C9. Rewrite
   `.claude/skills/content-stage/SKILL.md` so that it still serves C1 to
   C8 as today and also says the following. Every fact is taken from the
   C9 section of `docs/plans/C-content.md` and the header of `check.py`;
   where the skill and the section differ, the section is right and the
   skill is fixed.
   - Frontmatter: the description says C1–C9 and names fix PRs; the
     argument hint shows a C9 form (`C9b unit 05`).
   - Arguments. For C1 to C8 the argument is the section name, as today.
     For C9 the lead reads the C9 introduction, "Shared rules for C9" and
     the stage's subsection, and its branch must be the one in this
     list (`git branch --show-current`; otherwise it replies `BLOCKED:`
     with both names and stops):
     `C9a` → `pr/C9-a-structure`; `C9b note-check` →
     `pr/C9-b-note-check` (step 0 of C9b); `C9b unit NN` →
     `pr/C9-b-unit-NN`; `C9c unit NN` → `pr/C9-c-unit-NN`; `C9d` →
     `pr/C9-d-validation`; `C9 fix` → a branch `pr/C9-fix-<slug>` (the
     night's was `pr/C9-fix-decided`). NN is the two-digit unit; the word
     `unit` may be left out (`C9b 05`). A unit lead also reads its
     unit's budget row.
   - Fix PRs (`C9 fix`). A fix PR follows decisions, it makes none. The
     orchestrator's message names the blocked.md entries whose State
     lines are the spec (read in the main checkout's copy) and the
     `fix(content): …` commit message. Without them the lead replies
     `BLOCKED: C9 fix needs the decided entries` and stops. It changes
     only what those State lines name, with a fresh `coder-opus` session,
     then a rerun line per changed unit (below). The Shared rules for C9
     hold (ids never change or disappear, no live item moves to another
     lesson).
   - Who does what in C9: the writing goes to `coder-opus`, one fresh
     call per unit; validation, and C9a's step 7 check, go to a fresh
     `general-purpose` Opus session that gets only the inputs the section
     lists and never the coder's reasoning; C9d's verbatim sessions run
     from the main checkout as C8's do; C9d records findings only, like
     C7.
   - The venv. `check.py` and `run-fixtures.sh` need the Python venv at
     `scripts/content/morph/.venv` (C7, the C9b note check, every C9b and
     C9c unit, and a fix PR whose validation rechecks morphology). It is
     made once per worktree, from `scripts/content/morph/`, with the
     setup line of `check.py`, quoted in a code block on one line:
     `uv venv --python 3.12 .venv && uv pip install --python
     .venv/bin/python -r requirements.txt`. It lives in the worktree, is
     gitignored and is ignored by eslint and prettier, so it stays in
     place for `ci-local.sh` and the gate and is never moved aside or
     committed. Without it `run-fixtures.sh` exits 2.
   - The rerun line. After any change to a unit that already has a
     validation pass (a review fix, a fix PR), a fresh validation session
     that wrote neither the content nor an earlier pass rechecks the
     changed fields and adds one line to that unit's C9 section in
     `content/pipeline/validation.md`. The skill gives its start as
     `- rerun YYYY-MM-DD · scope: <the changed fields>`, followed by what
     was checked and the findings.
   - Step 4 (the verify after each unit or check) keeps the grep in the
     form of step 2 and says that C9's verify list is the one in "Shared
     rules for C9" and in the stage's own "→ verify" paragraph. C9b and
     C9c unit commits are `feat(content): unit NN recycling and chunks`.
   - Finish is implement-plan's Finish: the stage's verify output as
     evidence, `bash scripts/ci-local.sh` until it prints `ci-local: all
     green`, push, `gh pr create`, then `bash scripts/local-gate.sh` on
     the pushed head (red → fix, commit, push, run it again) and the last
     line `PR: #<number>`.

   → verify:
   - `bash -c 'for s in "pr/C9-a-structure" "pr/C9-b-note-check"
     "pr/C9-b-unit-NN" "pr/C9-c-unit-NN" "pr/C9-d-validation"
     "pr/C9-fix-" "scripts/content/morph/.venv" "rerun YYYY-MM-DD"
     "bash scripts/local-gate.sh" "C1–C9" "recycling and chunks"; do
     printf "%s %s\n" "$(grep -cF -- "$s"
     .claude/skills/content-stage/SKILL.md)" "$s"; done'` prints a count
     of 1 or more on every line (each is 0 on main today);
   - `grep -cF "C1–C7" .claude/skills/content-stage/SKILL.md` prints 0
     (1 on main);
   - `grep -cF 'uv venv --python 3.12 .venv && uv pip install --python
     .venv/bin/python -r requirements.txt'
     .claude/skills/content-stage/SKILL.md
     scripts/content/morph/check.py` prints 1 for each file, so the
     skill's setup line is `check.py`'s, character for character;
   - the five branch names of the first check are also in
     `docs/plans/C-content.md` (`grep -cF` of each prints 1 or more), so
     the skill names the section's branches;
   - step 2's first check still prints its three lines, and `pnpm
     format:check` passes;
   - read-through by a fresh `general-purpose` session that gets only the
     new skill file and `docs/plans/C-content.md`, asked for
     `/content-stage C9c unit 10`: the branch (`pr/C9-c-unit-10`), who
     writes (`coder-opus`, a fresh call), who validates (a fresh
     `general-purpose` Opus session), the venv setup line, the verify
     commands, and the Finish commands in order (`ci-local.sh`, push and
     `gh pr create`, `local-gate.sh`, `PR:` line); for `/content-stage
     C9 fix` with no entries named: what the lead does (`BLOCKED:` and
     stop); and every sentence of the skill that contradicts
     `C-content.md` (expected: none). Its answers go in the PR body; a
     wrong answer or a named contradiction is fixed and asked again in a
     new session.

## Done when

- With a probe under `scripts/content/morph/.venv`, `pnpm format:check`
  failed before the `.prettierignore` line and passes with it; the probe
  is gone.
- The new name grep prints nothing in the worktree, still prints a unit
  file and a `content/validation.md` that hold a name, and is the only
  form in the skill, the content rule and `C-content.md`.
- `scripts/owned-patterns.test.ts` passes with cases (a) to (h); the run
  over the real plan files drops exactly the Off limits paths listed in
  step 3 (plus any from newer plan files, each checked) and adds none.
- The skill passes step 4's greps and the fresh session's read-through
  names no contradiction with `docs/plans/C-content.md`.
- `git diff --stat origin/main...HEAD` lists only the six owned files.
- `bash scripts/ci-local.sh` is green.
- The local gate is green on the pushed head (`bash
  scripts/local-gate.sh`, which also runs the full e2e suite through
  `bash scripts/e2e.sh`; this is plan 39's gate, there is no hosted CI
  run on a PR any more).
- The three-lens review has no blocking findings.

## Commits

1. `build(harness): prettier ignores .venv directories`
2. `docs(harness): content name grep leaves out validation.md`
3. `fix(harness): ownership hook skips Off limits blocks inside Owns`
4. `docs(harness): content-stage skill covers C9`

PR title: `fix(harness): venv ignore, name grep, ownership hook, C9 in the content-stage skill`.

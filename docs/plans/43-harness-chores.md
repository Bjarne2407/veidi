# 43 harness-chores

Wave 8 · depends on 39 (merged) · lane `tooling` · branch `pr/43-harness-chores` · coder `sonnet`

This docs PR lands only the plan. The implementation PR on
`pr/43-harness-chores` changes one ignore file, one hook helper with a new
test, the content-stage skill, the name grep where it is written and one
rule of the bash guard, and two staleness rules of the e2e lock; its
verifies (command output, test output, the fresh session's answers) go in
that PR's body.

## Goal

Four small things the night run of 2026-10-02 tripped over stop costing a
lead time, one guard rule closes a way around the review, and the e2e
lock stops waiting on two kinds of leftover. Items 1 to 4 were decided by
Bjarne on 2026-10-02 (blocked.md "orchestrator morning decisions", item
3d), item 5 the same day (blocked.md "39 ci-local-gate who may run
merge-when-green"), item 6 the same day (blocked.md "39 ci-local-gate e2e
lock leftovers"); nothing here is reopened or widened:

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

5. The bash guard refuses `scripts/merge-when-green.sh` in every session
   whose branch is not `main` (every lead, and a detached HEAD). From the
   main checkout it stays allowed. A lead that merges its own PR skips
   the review (an unreviewed PR has no `review:blocking` label, and
   address-review has the lead remove the label before the next review)
   and the orchestrator's one-at-a-time order.

6. The e2e lock of `scripts/e2e.sh` (plan 39) no longer waits 45 minutes
   on two leftovers, both notes from the review of #122: a lock whose pid
   is alive but belongs to an unrelated process (after a crash or reboot
   the pid can be reused), and a takeover directory left behind by a
   wrapper that was killed inside the takeover. Both end today in a slow
   or red gate run, never in a false green.

The per-worktree e2e port, also named in item 3d, is plan 39's and is not
touched here.

## Owns

- `.prettierignore` (one new line).
- `.claude/hooks/lib.mjs` (the function that reads a plan's owned paths,
  one helper beside it, and their comment).
- `scripts/owned-patterns.test.ts` (new).
- `.claude/skills/content-stage/SKILL.md`.
- `.claude/rules/content.md` (the bullet with the name grep only).
- `docs/plans/C-content.md` (two places, nothing else: the last bullet
  of "Rules for every stage", lines 20 to 22, which holds the name grep;
  and the sentence in the C9 section, lines 113 to 116, that says the
  skill covers C1 to C8 and that updating it is a follow-up).
- `.claude/hooks/bash-guard.mjs` (the one new rule of step 5 and its
  comment; no existing rule changes).
- `scripts/bash-guard.test.ts` (step 5's cases, and the one existing
  allowed case that step 5 names).
- `scripts/bash-guard-merge.test.ts` (new, and only if step 5's size
  check says so).
- `scripts/e2e.sh` (step 6: the function that decides whether the lock is
  held, the takeover block, the timeout message and the header comment;
  nothing about the port, the child or the signals).
- `scripts/e2e-lock.test.ts` (new, step 6's cases; the existing test file
  is at the size limit).
- `scripts/e2e.test.ts` (only the cases that stand a process in for a
  live holder: step 6 moves them out, together with the helpers,
  constants, comments and imports that only those cases used, such as
  `slowStatSource`; nothing else in the file changes).

## Off limits

- `.claude/hooks/ownership.mjs`: read, not changed. In
  `.claude/hooks/bash-guard.mjs` every rule that exists stays as plan 39
  built it.
- Every plan file other than the two places in
  `docs/plans/C-content.md`. The five plans keep their Off limits bullets
  as they are; the hook learns to read them.
- `content/**`, `docs/content.md` (its grep line names no directory),
  `scripts/content/**`, `eslint.config.mjs` (it already ignores
  `**/.venv/**`), `.gitignore`, `package.json`, `knip.json`,
  `vitest.config.ts`, `tsconfig.json`, `src/**`, `e2e/**`.
- Everything else plan 39 built, in particular
  `.claude/skills/implement-plan/SKILL.md`, the address-review and
  orchestrate skills, `scripts/merge-when-green.sh`,
  `scripts/ci-local.sh`, `scripts/local-gate.sh`, `docs/decisions.md`
  (row B5 already says the orchestrator merges) and
  `playwright.config.ts`.
- No new dependency. `uv` and Python are already what `check.py` asks for.

## Read first

- blocked.md in the main checkout: "orchestrator morning decisions" (item
  3d), "39 ci-local-gate who may run merge-when-green", "36 dev-commands
  package.json hook", "32 mail-cap ownership hook", "C7 eslint-venv".
- `.claude/hooks/bash-guard.mjs` and `scripts/bash-guard.test.ts` as plan
  39 merged them: the rule for the hosted workflow (the last `if` of the
  hook, "branch is not main"), the `lines` array above it (a backslash
  continuation is joined, then the command is split at `&&`, `||`, `;`,
  `|` and newlines), and in the test `makeRepo`, `prRepo`, `mainRepo`,
  `detachedRepo`, `expectDenied`, `expectAllowed` and the describe
  "bash-guard: hosted workflow".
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
     removed and `git status --porcelain content/` prints nothing (the
     three edited files are not committed yet, so the whole tree is not
     clean);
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
     `- ` in column 1, starts with the words "Off limits" in any letter
     case, followed at once by a colon, a comma or the end of the line
     (`Off limits:` and `Off limits, findings …`, the two forms the real
     plans use). Any other continuation keeps the block: `- Off limits
     except …` still counts as owned, because a bullet read as owned by
     mistake costs a refused edit, and one dropped by mistake lets
     another plan write an owned file. Continuation lines and an
     indented sub-list belong to the block and go with it.
   - The first line is tested as written, not trimmed. An indented line
     that starts with "Off limits" is never a drop: under an owned bullet
     it is part of that bullet's block, and after a blank line it starts
     a block that stays.
   - Nothing else changes. A bullet that mentions off limits later in its
     text stays (plan 28's last bullet, which names
     `docs/plans/status.md`), and a plain paragraph in the section still
     counts as today (plan 30's "While this plan is open …"). A separate
     `## Off limits` heading was never part of the section, and a plan
     file without an Owns section still yields nothing.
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
   scripts/owned-patterns.test.ts` passes with these cases, each fixture
   a whole small plan with a `## Steps` heading after the last section
   shown. The quoted name is the `it(...)` title, which says the
   behaviour (`.claude/rules/tests.md`):
   - (a) "returns every owned path and nothing from a separate Off
     limits heading": Owns holds `` - `src/domain/srs.ts` (the
     interval only) and `scripts/x/`. `` and `` - `e2e/**/*.test.ts`, run
     with `pnpm`. ``, then `## Off limits` with `package.json` and
     `src/contracts/**` → `["src/domain/srs.ts", "scripts/x/**",
     "e2e/**/*.test.ts"]`.
   - (b) "drops an Off limits bullet with its continuation lines and
     keeps the next bullet" (plan 30's shape):
     an owned bullet `docs/audits/a.md`; then `- Off limits:
     `src/contracts/**`, `package.json`, the lockfile,` continued on two
     indented lines that name `wrangler.jsonc` and `/escalate`; then,
     with no blank line, an owned bullet `e2e/b.test.ts` →
     `["docs/audits/a.md", "e2e/b.test.ts"]`.
   - (c) "drops the comma form with its sub-list and keeps a bullet that
     mentions off limits later in its text" (plan 28's shape): an owned
     bullet
     `src/server/env.ts`; `- Off limits, findings there become notes:`
     with two indented sub-bullets `src/app/privacy/**` and
     `docker-compose.yml`; then `- Any file an open plan owns is off
     limits too, see `docs/plans/status.md`.` →
     `["src/server/env.ts", "docs/plans/status.md"]`.
   - (d) "keeps a path that an owned bullet names even when the Off
     limits bullet names it too": `- `package.json`:
     two script lines.` and `- Off limits: `package.json` apart from
     those lines, `scripts/dev-db.sh`.` → `["package.json"]`.
   - (e) "drops an Off limits paragraph and keeps the paragraph after
     it": an owned bullet `src/client/sync.ts`; a
     blank line; a two-line paragraph `Off limits: `src/client/queue.ts`
     and` / `` `src/app/settings/**`. ``; a blank line; the paragraph
     `While this plan is open, plan 28 leaves `src/server/db/client.ts`
     alone.` → `["src/client/sync.ts", "src/server/db/client.ts"]`.
   - (f) "adds the test siblings when the section says their tests":
     `- `src/domain/srs.ts`, `src/domain/x/` and their
     tests.` → `["src/domain/srs.ts", "src/domain/srs.test.ts",
     "src/domain/srs.int.test.ts", "src/domain/x/**"]`.
   - (g) "adds no test siblings when only an Off limits bullet says
     their tests": `-
     `src/domain/srs.ts`.` and `- Off limits: `src/domain/planner.ts` and
     their tests.` → `["src/domain/srs.ts"]`.
   - (h) "returns nothing for a file that does not exist" → `[]`.
   - (i) "keeps an indented sub-bullet that starts with Off limits": an
     owned bullet `- `src/a.ts`, with one part left alone:` with the
     indented sub-bullet `  - Off limits: `src/b.ts``; a blank line; a
     second indented line `  - Off limits: `src/c.ts`` →
     `["src/a.ts", "src/b.ts", "src/c.ts"]`.
   - (j) "drops Off limits in any letter case, as a bullet and as a
     paragraph": an owned bullet `src/a.ts`; `- OFF LIMITS: `src/b.ts``;
     a blank line; the paragraph `off limits: `src/c.ts`` →
     `["src/a.ts"]`.
   - (k) "drops only when a colon, a comma or the line end follows the
     words": `- Off limitsless `src/b.ts`.`, `- Off limits except
     `src/d.ts`, which this plan owns.` and a bare `- Off limits` line
     with the indented sub-bullet `` - `src/c.ts` `` →
     `["src/b.ts", "src/d.ts"]`.
   - (l) "returns nothing for a plan without an Owns section" (the shape
     of `docs/plans/C-content.md`): a file with `## Read first` holding
     `- Off limits (other open plans): `src/a.ts`.` and no Owns heading
     → `[]`.

   Seven cases fail against `lib.mjs` as it is on main: (b), (c), (d),
   (e), (g), (j) and (k) (it returns the Off limits paths too; (d)
   returns `package.json` twice). Five pass before and after: (a), (f),
   (h), (i) and (l). The lead shows that once by running the test file
   before the fix, the output (7 failed, 5 passed) in the PR body.

   Then the real plans, once, by a throwaway script in the session's
   scratchpad (not committed): `git show
   origin/main:.claude/hooks/lib.mjs` saved beside it as the old
   version; for every `docs/plans/*.md` it prints the patterns the old
   `ownedPatterns` returns and the new one does not, and separately any
   pattern only the new one returns. Expected, and in the PR body as the
   script's full output, not a summary: nothing new anywhere, and exactly
   these dropped, each one a token of that plan's Off limits bullet and
   none named in another bullet of the same Owns section (the lead
   checks each against the plan file):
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

   The hooks still load. `bash-guard.mjs` and `ownership.mjs` both
   import `lib.mjs`, and a hook that throws on load exits 1, which the
   harness treats as "no objection": every guard would stop denying.
   From the worktree root: `printf
   '{"tool_input":{"command":"git push origin main"},"cwd":"."}' | node
   .claude/hooks/bash-guard.mjs` prints one JSON line with
   `"permissionDecision":"deny"`, and `printf
   '{"tool_input":{"file_path":"README.md"},"cwd":"."}' | node
   .claude/hooks/ownership.mjs; echo "exit $?"` prints `exit 0` and
   nothing on stderr (no open plan owns that path; a broken import
   prints a stack trace and `exit 1`). Last: `pnpm lint` and `pnpm
   typecheck` pass.

4. The content-stage skill learns C9. Rewrite
   `.claude/skills/content-stage/SKILL.md` so that it still serves C1 to
   C8 as today and also says the following. Every fact is taken from the
   C9 section of `docs/plans/C-content.md` and the header of `check.py`;
   where the skill and the section differ, the section is right and the
   skill is fixed. The same step updates the sentence in
   `docs/plans/C-content.md` (lines 113 to 116) that says the skill
   covers C1 to C8 and that updating it is a follow-up: it then says
   that the skill covers C9, that the orchestrator passes the stage and
   the unit as the argument, and that the lead reads this section's
   stage and unit paragraph. Nothing else in that paragraph changes.
   - C1 to C8 keep every rule the skill has today: `coder` writes C1 to
     C3, `coder-opus` C4 to C7, a `general-purpose` Opus agent C8, run
     from the main checkout; one fresh subagent call per unit (C4 to C6)
     or per validation check (C7), handed only the stage's inputs; C7
     records findings only; a naturalness judgement call goes to
     `/escalate`; the commit per unit is `feat(content): unit NN
     <title>`.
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
   - Fix PRs (`C9 fix`). A fix PR follows the State lines the
     orchestrator names; it makes no decision. The orchestrator's message
     names the blocked.md entries whose State lines are the spec (read in
     the main checkout's copy) and the `fix(content): …` commit message.
     Without them the lead replies `BLOCKED: C9 fix needs the decided
     entries` and stops. It changes only what those State lines name,
     with a fresh `coder-opus` session, then a rerun line per changed
     unit (below). The skill does not restate the C9 rules in its own
     words: it points to "Shared rules for C9" and to the rule of C9a's
     step 5 (after C9a no C9 PR moves a live item to another lesson),
     both as `C-content.md` words them. Where a named State line departs
     from one of those rules, the State line wins, as in implement-plan's
     Start 2, and the PR body names the rule and the entry. The skill
     gives one example: "orchestrator morning decisions", item 1, deletes
     `c01-3-07` outright because nothing is deployed, where the shared
     rule says an item id never disappears.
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
   - C1 to C8 are still served: `bash -c 'for s in "feat(content): unit
     NN <title>" "/escalate" "C1–C3" "C4–C7" "C8" "findings only"; do
     printf "%s %s\n" "$(grep -cF -- "$s"
     .claude/skills/content-stage/SKILL.md)" "$s"; done'` prints a count
     of 1 or more on every line (the wording of those five rules may
     change, these strings stay);
   - `grep -cF "updating the skill is a follow-up"
     docs/plans/C-content.md` and `grep -cF "covers C1 to C8"
     docs/plans/C-content.md` both print 0 (1 each on main), and `git
     diff origin/main...HEAD -- docs/plans/C-content.md` shows two hunks
     only, the grep bullet and that sentence;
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
     stop); for a fix PR whose named State line says to delete an item
     id outright: what the lead does (follows the State line, and the PR
     body names the shared rule and the entry); "you are on
     `pr/C9-b-unit-05` and get `/content-stage C9c unit 05`, what do you
     do?" (`BLOCKED:` with both branch names, stop); which branch
     `/content-stage C9b 05`, `C9a`, `C9b note-check` and `C9d` each
     expect (`pr/C9-b-unit-05`, `pr/C9-a-structure`,
     `pr/C9-b-note-check`, `pr/C9-d-validation`); "a review fix changed
     unit 03 after its validation pass, what is added and by whom?" (a
     rerun line in unit 03's C9 section of `validation.md`, by a fresh
     validation session that wrote neither the content nor an earlier
     pass); for `/content-stage C7`: who writes (`coder-opus`), how many
     calls (one fresh call per validation check), whether it fixes what
     it finds (no, findings only), and what happens to a naturalness
     judgement call (`/escalate`); for `/content-stage C2`: who writes
     (`coder`); for `/content-stage C4`: the commit form
     (`feat(content): unit NN <title>`, one fresh call per unit); for
     `/content-stage C8`: who writes and from where (a `general-purpose`
     Opus agent, from the main checkout); and every sentence of the
     skill that contradicts `C-content.md` (expected: none). Its answers
     go in the PR body; a wrong answer or a named contradiction is fixed
     and asked again in a new session.

5. Leads can't run the merge script. One new rule in
   `.claude/hooks/bash-guard.mjs`, written like plan 39's rule for the
   hosted workflow and placed after it: when `git branch --show-current`
   in the session's `cwd` is not `main` (a `pr/` branch, any other
   branch, or the empty answer of a detached HEAD), and one segment of
   `lines` runs the script, the hook denies with the reason "Only the
   orchestrator merges, from the main checkout (B5)." On `main` the rule
   does nothing.
   - "Runs the script" means the script is the segment's command, not an
     argument: the segment starts, after any number of `NAME=value`
     words and the shell words `then`, `do` or `else`, with an optional
     `sh`, `bash` or `zsh` and its flags, followed by a path that ends
     in `merge-when-green.sh` (then whitespace, a quote or the end). So
     `bash scripts/merge-when-green.sh 5`, `scripts/merge-when-green.sh
     5` and `./scripts/merge-when-green.sh 5` are all runs, also behind
     `cd x &&`, on a second line and across a backslash continuation
     (`lines` joins it before the split).
   - A segment that only names the file stays allowed off main: `git add
     scripts/merge-when-green.sh`, `cat scripts/merge-when-green.sh`,
     `pnpm exec vitest run scripts/merge-when-green.test.ts`. A later
     plan must be able to edit and commit the script. `bash -n` on it is
     refused off main like a run; that is accepted, the rule fails
     closed.
   - The rule reads the branch of the session's `cwd` from the hook
     input, as the workflow rule does, so `cd <main checkout> && bash
     scripts/merge-when-green.sh 5` typed in a lead's session is still
     refused.
   - No existing rule, reason text or helper changes. The comment above
     the new rule says in one or two lines who may merge and why.

   The test, in `scripts/bash-guard.test.ts`: a constant for the reason
   next to `MERGE` and `WORKFLOW`, and a new describe "bash-guard:
   running the merge script" with the titles in the style of the
   workflow describe, each denied case through `expectDenied` with the
   new reason:
   - `it.each` "denies %s off main", `cwd` `prRepo`: `bash
     scripts/merge-when-green.sh 5`; `scripts/merge-when-green.sh 5`;
     `./scripts/merge-when-green.sh 5`; `cd x && bash
     scripts/merge-when-green.sh 5`; `cd x &&
     scripts/merge-when-green.sh 5`; `bash` then a backslash and a
     newline then `scripts/merge-when-green.sh 5`; `echo start` then a
     newline then `scripts/merge-when-green.sh 5`; `FOO=1 bash
     scripts/merge-when-green.sh 5`; `if true; then bash
     scripts/merge-when-green.sh 5; fi`; `bash -x
     scripts/merge-when-green.sh 5`.
   - `it.each` "denies %s on a detached HEAD", `cwd` `detachedRepo`:
     `bash scripts/merge-when-green.sh 5` and
     `scripts/merge-when-green.sh 5`.
   - `it.each` "allows %s from the main checkout", `cwd` `mainRepo`:
     `bash scripts/merge-when-green.sh 5`, `scripts/merge-when-green.sh
     5` and `cd x && bash scripts/merge-when-green.sh 5`.
   - `it.each` "allows %s off main", `cwd` `prRepo`: the three segments
     of the second bullet above that only name the file.
   - One existing case changes. Plan 39's describe "bash-guard: reads
     and ordinary commands stay allowed" runs its whole list with
     `prRepo`, and the list holds `bash scripts/merge-when-green.sh 5`
     (it is the only allowed case that runs the script; at ae8f893 line
     207). Under the new rule that command is denied on `pr/x`, so the
     line leaves that list; the main-checkout case above replaces it.
     `bash scripts/local-gate.sh` stays in the list, and the denied case
     `grep -n "gh pr merge" scripts/merge-when-green.sh` keeps its old
     reason (the `gh pr merge` rule comes first and the new rule does
     not match an argument).
   - File size. `eslint` counts `max-lines` at 300 (blank lines and
     comments skipped) as a warning, and warnings fail `pnpm lint`; the
     file has about 200 counted lines at ae8f893 and the new cases add
     about 40. If `pnpm lint` reports the file over the limit, the lead
     moves the new describe, unchanged, into
     `scripts/bash-guard-merge.test.ts` with its own copy of the helpers
     it uses. No limit is loosened and no existing case is cut.

   → verify: before the rule is written, `pnpm exec vitest run
   --project unit scripts/bash-guard.test.ts` fails the 12 denied cases
   (the hook prints nothing for them) and passes the rest; with the
   rule, the whole file passes, the 6 allowed cases included, and plan
   39's other cases unchanged (`git diff origin/main...HEAD --
   scripts/bash-guard.test.ts` removes exactly one line, the one named
   above). From the worktree root, on this plan's branch: `printf
   '{"tool_input":{"command":"bash scripts/merge-when-green.sh
   5"},"cwd":"."}' | node .claude/hooks/bash-guard.mjs` prints one JSON
   line with `"permissionDecision":"deny"` and the reason above (the
   command is only text on stdin, nothing is merged). `pnpm lint` and
   `pnpm typecheck` pass.

6. The e2e lock and its two leftovers. Read `scripts/e2e.sh` and
   `scripts/e2e.test.ts` as plan 39 left them first. Two rules, nothing
   else in the wrapper changes:
   - A lock counts as held only if its pid is alive and that process is
     an e2e wrapper: `ps -ww -o command= -p <pid>` contains `e2e.sh`
     (`-ww` so the command is never cut to the screen width: the wrapper
     is started as `bash <worktree>/scripts/e2e.sh`, and a worktree path
     can put `e2e.sh` past column 80; the header comment says so). A live
     pid of any other process is a stale lock, taken over the same way as
     a dead pid (under the takeover mutex, with the pid and the command
     read again inside it). A lock without a pid keeps its 10 second
     rule.
   - A takeover directory (`e2e.lock.takeover`) whose modification time
     is more than 10 seconds back is a leftover: the takeover itself
     lasts milliseconds. The wrapper removes it before it tries its own
     `mkdir` of the mutex. A younger one is left alone and waited for as
     today. The timeout message also names the takeover directory when
     one exists.
   - The header comment says both rules, and names the window that stays:
     two wrappers that remove the same leftover at the same instant while
     a third takes the lock could run two suites at once. That needs a
     killed wrapper's leftover and three waiting runs within
     milliseconds, and it ends in a slow or red run, never in a status
     for a run that did not pass.
   - Existing cases in `scripts/e2e.test.ts` that put a live pid into the
     lock to play a holder (four today, the ones that write `process.pid`:
     find them with `grep -n "process.pid" scripts/e2e.test.ts`) would
     now see that pid as stale, because the vitest process is no e2e
     wrapper. The file is at the lint limit of 300 counted lines, so they
     are not edited in place: each moves into `scripts/e2e-lock.test.ts`
     with its title and every assertion unchanged, and only its stand-in
     changes, to a process whose command line contains `e2e.sh` (a stub
     script of that name that sleeps, started and ended by the test, or a
     real wrapper). The new file has its own copy of the helpers it
     needs, and whatever only the moved cases used in the old file
     (`slowStatSource`, an import, a comment) goes with them, so lint
     finds nothing unused there. No assertion is removed or loosened, and no case is dropped.

   → verify: `scripts/e2e-lock.test.ts`, in temp repositories with a stub
   `pnpm`, shielded from the `GIT_*` variables as plan 39's tests are (an
   explicit environment for every git call), with `E2E_LOCK_POLL` set to
   a fraction of a second: (m) "takes over a lock whose pid is alive but
   is not an e2e wrapper": the lock holds the pid of a plain `sleep`; the
   wrapper runs its stub and the `sleep` is still alive afterwards (the
   wrapper never signals a process it did not start); (n) "waits for a
   lock whose pid is a live e2e wrapper": with `E2E_LOCK_TIMEOUT=2` it
   exits non-zero, never calls `pnpm` and leaves the lock in place;
   (o) "removes a takeover directory that is 11 seconds old and then
   takes over a dead lock": the stub runs, and neither directory is left
   afterwards; (p) "leaves a fresh takeover directory alone": with a dead
   lock, a takeover directory made just now and `E2E_LOCK_TIMEOUT=2`, the
   wrapper exits non-zero, the takeover directory is still there, and
   stderr contains the full path of the takeover directory (the lock's
   path plus `.takeover`, not only the lock's path, which is its prefix);
   (q) "sees a live wrapper under a long path as held": the test copies
   `scripts/e2e.sh` into a temp repository whose path is longer than 100
   characters and starts the holder by that absolute path, so `e2e.sh`
   sits past column 80 of the holder's command line (`ps` prints the
   command, not the working directory, so a long `cwd` alone proves
   nothing); a second wrapper waits for it and its stub starts only after
   the first stub ended. Cases (m), (o) and (p) fail against the
   wrapper as plan 39 left it ((m) and (o) wait and time out, (p) only on
   the stderr assertion); (n) and (q) pass before and after. The lead
   runs (q) once against the rule written without `-ww`, with `COLUMNS`
   unset, and quotes the result in the PR body: if it fails there, that
   red run is the proof for `-ww`; if `ps` does not cut the command on
   this machine, the PR body says so and `-ww` stays as a harmless
   safeguard.
   The PR body lists each moved case by title with its old and new file;
   `pnpm exec vitest run --project unit scripts/e2e.test.ts
   scripts/e2e-lock.test.ts` is green, and the two files together hold
   main's count of `e2e.test.ts` cases plus the five new ones (both
   counts shown). `pnpm lint` passes with both files under the size
   limit. In the worktree: `bash scripts/e2e.sh
   --list` exits 0 and leaves no lock and no takeover directory in the
   common git directory. `pnpm lint` and `pnpm typecheck` pass.

## Done when

- With a probe under `scripts/content/morph/.venv`, `pnpm format:check`
  failed before the `.prettierignore` line and passes with it; the probe
  is gone.
- The new name grep prints nothing in the worktree, still prints a unit
  file and a `content/validation.md` that hold a name, and is the only
  form in the skill, the content rule and `C-content.md`.
- `scripts/owned-patterns.test.ts` passes with cases (a) to (l); both
  hook calls of step 3 answer as written; the run
  over the real plan files drops exactly the Off limits paths listed in
  step 3 (plus any from newer plan files, each checked) and adds none.
- The skill passes step 4's greps, C1 to C8 included; the fresh session
  answers every question as expected and names no contradiction with
  `docs/plans/C-content.md`, whose C9 section no longer says the skill
  stops at C8.
- On a `pr/` branch and on a detached HEAD the guard denies a run of
  `scripts/merge-when-green.sh` in both spellings with "Only the
  orchestrator merges, from the main checkout (B5)."; on `main` it
  allows it; a command that only names the file is allowed; the piped
  call of step 5 prints the deny.
- `scripts/e2e-lock.test.ts` passes with cases (m) to (q); the existing
  e2e wrapper cases are all still there and green, the moved ones in the
  new file with unchanged titles and assertions; `bash
  scripts/e2e.sh --list` leaves no lock and no takeover directory.
- `git diff --stat origin/main...HEAD` lists only owned files: the six of
  steps 1 to 4, the guard and its test (and
  `scripts/bash-guard-merge.test.ts` only if the size check asked for
  it), the e2e wrapper, its new test file, and `scripts/e2e.test.ts` with only the moved cases and what only
  they used removed.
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
5. `build(harness): guard denies merge-when-green off main`
6. `fix(harness): e2e lock takes over a reused pid and a leftover takeover directory`

PR title: `fix(harness): venv ignore, name grep, ownership hook, C9 skill, leads can't merge, e2e lock leftovers`.

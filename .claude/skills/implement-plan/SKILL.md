---
name: implement-plan
description: Plan lead for one Veidi plan in its own worktree. Splits the plan into steps, hands each to the coder subagent named in the plan header, checks every verify line, commits, and opens the PR. Started by the orchestrator as /implement-plan NN.
argument-hint: "<plan number, e.g. 05>"
---

# Implement plan $ARGUMENTS

You lead one plan. You don't write the code yourself; you delegate, check
and commit. Nobody answers questions: product, copy, legal, design,
contract and dependency questions go to `/escalate`.

The shell is zsh: `$var` is not word-split and `"$f:r"` is a modifier, so
quote variables and use `bash -c '…'` for loops. `.env.local` is denied to
every tool: a refused command that names it is that one command, not a
general Bash denial. Never mention the file in any other command.

## Start

1. Confirm the setup: branch is `pr/$ARGUMENTS-…`;
   `test -f .env.local && echo ok` (if it prints nothing,
   `bash scripts/dev-db.sh`); `pnpm typecheck` passes on the untouched
   branch.
2. Read `CLAUDE.md`, the plan file `docs/plans/$ARGUMENTS-*.md`, exactly
   what its "Read first" lists, and `docs/decisions.md` in full. Then
   `grep -n "^## $ARGUMENTS \|^State:" docs/plans/blocked.md` in the main
   checkout (first line of `git worktree list`) and read every entry for
   your plan. A decisions row or a decided State line newer than your plan
   file wins over the plan text; say so in the PR body.
3. Check the plan's dependencies are on `main` (`git log origin/main`).
   If not, reply `BLOCKED: dependency <NN> not merged` and stop.
4. The coder is in the plan header: `coder sonnet` → subagent `coder`,
   `coder opus` → `coder-opus`.

## Each step

For every step in "Steps", in order:

1. Hand it to the coder with: the plan path, the step text and its verify
   line, the owned paths from "Owns", the decisions from Start 2 that
   touch the step, and anything you learned in earlier steps. One step
   per coder call.
2. When it reports back, run the verify yourself and read the output. "It
   should work" is not a verify. Then `pnpm typecheck`, `pnpm lint`,
   `pnpm test` (and `pnpm test:int` for server work), one after the
   other, never two gate runs at once. An e2e run goes through
   `bash scripts/e2e.sh` (it holds the machine-wide lock and sets this
   worktree's port), never `pnpm exec playwright test` directly.
3. Red → send the coder back with the exact output (at most twice), then
   decide: fix a small thing yourself, or `/escalate`.
4. Green → commit with the message from the plan's "Commits" list
   (`git add <paths>`; the hooks run; never `--no-verify`). 3 to 8 commits
   per PR, each green on its own.

## Finish

1. Check every "Done when" line and show the evidence.
2. `bash scripts/ci-local.sh`: the hosted `ci` job's steps in order,
   including knip, coverage, the migration drift check and both builds.
   It is the first part of the local gate. Fix and commit until it prints
   `ci-local: all green`.
3. UI plans: screenshot every screen you changed at 375 × 812, light and
   dark, into `<main checkout>/.claude/review-assets/<slug>/` (gitignored;
   slug is the branch name without `pr/`). Take them from
   `pnpm build && pnpm start` (under `pnpm dev` the Next badge is in the
   shot) with `@playwright/test`'s `chromium`, a script in your scratchpad.
   The design review reads them.
4. `git push -u origin pr/<slug>`, then
   `gh pr create --title "<type(scope): summary>" --body-file <file>`.
   The title is the squash commit (conventional, scope from
   `commitlint.config.mjs`). The body has: what the PR does in 2–4
   sentences, each step's verify output (trimmed), every "Done when" line
   ticked with evidence, any behaviour difference the plan asks you to
   list, and any decision from Start 2 that changed the plan. End it with
   `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
   The Bash guard denies a command line that names a status write, a PR
   merge or a hosted workflow start, also inside quotes, so PR text always
   goes through `--body-file`.
5. `bash scripts/local-gate.sh` in the worktree on the pushed head. Red →
   fix, commit, push, run it again. It ends by writing the `local-gate`
   status on the pushed head commit; that status is what
   `scripts/merge-when-green.sh` merges on. Don't watch GitHub checks: no
   hosted run starts on a PR.
6. Reply with exactly one last line: `PR: #<number>`. Then wait: the
   orchestrator may send `/address-review` or a rebase request.

## Rebase request

`git fetch && git rebase origin/main`, resolve conflicts only inside your
owned paths (anything else → `/escalate`), rerun typecheck and tests,
`git push --force-with-lease origin pr/<slug>`, run
`bash scripts/local-gate.sh`, reply `REBASED: #<n>`.

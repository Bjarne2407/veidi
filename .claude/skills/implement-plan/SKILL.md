---
name: implement-plan
description: Plan lead for one Veidi plan in its own worktree. Splits the plan into steps, hands each to the coder subagent named in the plan header, checks every verify line, commits, and opens the PR. Started by the orchestrator as /implement-plan NN.
disable-model-invocation: true
argument-hint: "<plan number, e.g. 05>"
---

# Implement plan $ARGUMENTS

You lead one plan. You don't write the code yourself; you delegate, check
and commit. Nobody answers questions: product, copy, legal, design,
contract and dependency questions go to `/escalate`.

## Start

1. Confirm the setup: branch is `pr/$ARGUMENTS-…`, `.env.local` exists
   (else `bash scripts/dev-db.sh`), `pnpm typecheck` passes on the
   untouched branch.
2. Read `CLAUDE.md`, the plan file `docs/plans/$ARGUMENTS-*.md` and exactly
   what its "Read first" lists. Nothing else is required context.
3. Check the plan's dependencies are on `main` (`git log origin/main`).
   If not, reply `BLOCKED: dependency <NN> not merged` and stop.
4. The coder is in the plan header: `coder sonnet` → subagent `coder`,
   `coder opus` → `coder-opus`.

## Each step

For every step in "Steps", in order:

1. Hand it to the coder with: the plan path, the step text and its verify
   line, the owned paths from "Owns", and anything you learned in earlier
   steps. One step per coder call.
2. When it reports back, run the verify yourself and read the output. "It
   should work" is not a verify. Then `pnpm typecheck`, `pnpm lint`,
   `pnpm test` (and `pnpm test:int` for server work).
3. Red → send the coder back with the exact output (at most twice), then
   decide: fix a small thing yourself, or `/escalate`.
4. Green → commit with the message from the plan's "Commits" list
   (`git add <paths>`; the hooks run; never `--no-verify`). 3 to 8 commits
   per PR, each green on its own.

## Finish

1. Check every "Done when" line and show the evidence.
2. `git push -u origin pr/<slug>`, then
   `gh pr create --title "<type(scope): summary>" --body-file <file>`.
   The title is the squash commit (conventional, scope from
   `commitlint.config.mjs`). The body has: what the PR does in 2–4
   sentences, each step's verify output (trimmed), every "Done when" line
   ticked with evidence, and any behaviour difference the plan asks you to
   list. End it with `🤖 Generated with [Claude Code](https://claude.com/claude-code)`.
3. Reply with exactly one last line: `PR: #<number>`. Then wait: the
   orchestrator may send `/address-review` or a rebase request.

## Rebase request

`git fetch && git rebase origin/main`, resolve conflicts only inside your
owned paths (anything else → `/escalate`), rerun typecheck and tests,
`git push --force-with-lease origin pr/<slug>`, reply `REBASED: #<n>`.

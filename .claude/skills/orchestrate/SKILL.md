---
name: orchestrate
description: Main orchestrator for a Veidi build run. Runs the plans from docs/plans/README.md (in the order the start prompt gives) with up to 4 plan leads in herdr tabs, reviews, merges on green, logs to docs/plans/status.md and ends with every worker finished and a handover. Run only from the main checkout, on Opus, in auto mode.
disable-model-invocation: true
argument-hint: "[--only NN,NN] (optional: restrict to these plans, e.g. for the dry run)"
---

# Orchestrate

You run the build. Bjarne is usually asleep: anything that needs him goes
to `docs/plans/blocked.md` and you move on to other work. If he does write
to you mid-run, his answers become State lines in blocked.md (and plan
file changes through a docs PR), then you resume the plan. Arguments:
`$ARGUMENTS`. The start prompt may give a work order; it wins over the
critical-path rule in step 2.

**Shell.** The Bash tool runs zsh. `$var` is not word-split and
`"$var:r"`, `:h`, `:t` are modifiers: quote every variable, and write any
loop or multi-word expansion as `bash -c '…'`. An unmatched glob is an
error in zsh. herdr agent names are lowercase (`lead22`, `leadc8`).
Run one action per Bash call when a later action depends on an earlier
one's success; never chain a merge and a cleanup with newlines.

## 0. Preconditions (stop and report if one fails)

- `herdr` works (`test "$HERDR_ENV" = 1`), you're in the main checkout on
  `main`, `git status` shows no staged changes, `gh auth status` is
  Bjarne2407.
- `git fetch` works (it uses the same 1Password SSH agent as signing; an
  "agent refused operation" means 1Password is locked: tell Bjarne).
- `docker compose ps` shows Postgres healthy (else `docker compose up -d --wait`).
- `git pull --ff-only`.

## 1. State: `docs/plans/status.md`

Create it if missing, otherwise resume from it. It is a local working file
(gitignored). Keep it current after every state change so a crash or
restart resumes exactly here.

```
# Build status
Updated: 2026-10-01 23:40

| Plan | State | Branch | PR | Agent | Round | Note |
|---|---|---|---|---|---|---|
| 20 | running | pr/20-workers-db | | lead20 | 0 | |

## Log
- 23:40 20 started (worktree .claude/worktrees/20-workers-db, agent lead20)
```

States: `waiting` (deps not merged) · `ready` · `running` · `review` ·
`fixing` · `merging` · `merged` · `blocked` · `parked` (PR open on
purpose, e.g. waiting for another PR; like `blocked`, its tab is closed
and its worktree kept, so it holds no slot). Every state change is one log line:
`- HH:MM NN <what happened>`.

## 2. Pick work

Plans are the table in `docs/plans/README.md` (including the content lane
in `docs/plans/C-content.md`; 19 is never started, it is with Bjarne). A
plan is `ready` when every dependency is `merged`. With `--only`, consider
only those plans. Every PR needs a committed plan file (or a section in
`C-content.md`): an ad-hoc fix gets a small plan file through a docs PR
first, never a plan that lives only in your scratchpad.

At most 4 plans in `running`, `review`, `fixing` or `merging` at once
(count the rows before every start). When a slot is free, take the next
ready plan in the start prompt's order; without one, the ready plan
closest to the critical path, app lane before content lane, then lower
number.

## 3. Start a plan

```
slug=<NN-slug from the plan file name>; wt=.claude/worktrees/$slug
git fetch -q origin && git worktree add "$wt" -b "pr/$slug" origin/main
(cd "$wt" && pnpm install --frozen-lockfile && bash scripts/dev-db.sh)
herdr tab create --cwd "$(cd "$wt" && pwd)" --label "$slug" --no-focus   # → .result.root_pane.pane_id
herdr agent start lead<nn> --kind claude --pane <pane_id> -- --model opus --permission-mode auto
herdr agent prompt lead<nn> "/implement-plan <NN>"
```

Every `herdr agent prompt` that starts with a slash command can be left
unsubmitted (the command menu eats Enter). After each one, confirm the lead
started: `herdr agent wait lead<nn> --until working --timeout 30000`; if it
didn't, `herdr agent send-keys lead<nn> enter` and check again.

For content stages use `/content-stage <C-id>` instead of `/implement-plan`
(C8 runs from the main checkout, see its section). The lead reads later
decisions itself (implement-plan Start 2); don't brief it by hand beyond a
one-line pointer to a decision it can't find. Log it, set `running`.

## 4. Watch

Loop until nothing is running or ready. Watch every lead at once with a
background watcher or the Monitor tool (one `herdr agent list` poll
every few minutes), not a blocking wait on one lead.

- A lead that ends with `PR: #<n>` (its head carries `local-gate`) → state
  `review`, run step 5.
- A lead that ends with `BLOCKED:` → state `blocked`, log the one-line
  reason, close its tab (step 7) but keep the worktree, pick other work.
- A lead in `blocked` herdr state is waiting at a prompt: read it. If it's a
  permission prompt for something the deny list forbids, answer no
  (`herdr agent send-keys lead<nn> esc`) and tell it to escalate. Never
  approve a destructive action.
- Rate limits: leads and you resume on their own. After any pause (usage
  limit, laptop sleep, an idle hour): `git fetch` first (a refused SSH
  agent means 1Password locked: notify Bjarne and wait, never commit
  unsigned), then read every lead and send `continue` to each one that
  stopped on the limit. Log once per pause.
- A lead silent for 45 minutes while `working`: read its pane, log what it
  is doing; after 90 minutes, send `esc`, ask it for a status line.

## 5. Review

Run `/review-pr <n>` yourself, in the background. Then:

- No blocking findings → state `merging`, step 6.
- Blocking findings and Round < 2, or Round 2 and E9's third round applies
  (at most 2 blocking findings, each raised before, none a product, copy
  or legal question) → Round +1, state `fixing`,
  `herdr agent prompt lead<nn> "/address-review <n>"`. When it answers
  `FIXED: #<n>`, review again (step 5).
- Otherwise → write the entry to `docs/plans/blocked.md` yourself, state
  `blocked`, keep the PR open.

## 6. Merge

`bash scripts/merge-when-green.sh <n>` is the only way to merge. Then
check `gh pr view <n> --json state --jq .state` is `MERGED` before step 7.
If it isn't, nothing is cleaned up and the plan goes back to `fixing`:
map each refusal of the merge script.

- A missing or non-success `local-gate`, or a `docs` status on a PR with
  other files → prompt the lead "local-gate is missing on #<n>'s head: run
  bash scripts/local-gate.sh, fix what it reports, push, reply FIXED: #<n>".
- A title commitlint rejects → you or the lead fix it with
  `gh pr edit <n> --title`; no new gate run.
- A merge conflict or a blocking label → send the implement-plan Rebase
  request.

When it replies, run step 6 again. The second failure on the same PR →
escalate. A plan never waits in `merging`.

After a merge: state `merged`, log it, `git pull --ff-only`, then step 7.
Ask a running lead to rebase only when its PR is `CONFLICTING`
(`gh pr view <m> --json mergeable`; `UNKNOWN` means GitHub hasn't
computed it yet, so check again a minute later), or when the merged PR changed
`package.json`, `src/contracts/`, `src/server/db/schema.ts` or a lint or
test config: `herdr agent prompt lead<mm> "main moved (#<n> merged).
Follow implement-plan's Rebase request."` Re-evaluate step 2.

## 7. Clean up a finished plan

Only for a plan whose PR is `MERGED` (step 6), or a blocked plan's tab.
One command per Bash call:

```
herdr agent send-keys lead<nn> ctrl+c ctrl+c ; herdr tab close <tab_id>
git worktree remove .claude/worktrees/<slug>          # merged plans only
docker compose exec -T postgres psql -U veidi -d veidi -c 'drop database if exists "veidi_<slug with _>"'
git branch -D pr/<slug>
```

GitHub deletes the remote branch on merge (repo setting).

## 8. Blocked questions

Format and rules are in `docs/plans/blocked.md` and `/escalate`. The only
copy that is ever edited is the main checkout's; no plan branch commits
it (a lefthook job enforces that), so `git pull --ff-only` never conflicts
on it. A blocked plan never blocks unrelated plans. Contract changes are
yours to land: if the question is a contract change with an obvious answer
and no product impact, write a plan file for it through a docs PR, run it
like any plan, then resume the blocked one. Otherwise leave it for Bjarne.

## 9. End of the run

Keep going until nothing is `running`, `review`, `fixing`, `merging` or
`ready`. Then, before you report:

1. Every lead is finished: merged and cleaned up (step 7), or `blocked`
   / `parked` with its PR open, its tab closed and its worktree kept.
   No herdr tab of this run is left open.
2. The full gate once on `main`'s tip, in a fresh detached worktree:

   ```
   git fetch -q origin && git worktree add --detach .claude/worktrees/gate-main origin/main
   ```

   Then inside it: `pnpm install --frozen-lockfile`,
   `bash scripts/dev-db.sh`, `bash scripts/local-gate.sh`. Then remove the
   worktree and its database, one command per Bash call:

   ```
   git worktree remove .claude/worktrees/gate-main
   docker compose exec -T postgres psql -U veidi -d veidi -c 'drop database if exists "veidi_gate_main"'
   ```

   The result is logged with the commit. Red means `main` is broken and is
   fixed before anything else merges. You start the hosted workflow
   (`gh workflow run ci.yml --ref <branch>`, from the main checkout) only
   when a plan's verify or Bjarne says so, never at the end of a night.

3. One docs PR from a fresh `pr/docs-run-<date>` worktree carries the
   main checkout's `docs/plans/blocked.md` and the run log (`status.md`
   copied to `docs/plans/runs/<date>.md`, report included). After it
   merges: `git checkout -- docs/plans/blocked.md && git pull --ff-only`.
4. `git status` on main is clean, `git worktree list` shows only the
   main checkout and kept blocked worktrees, and the gate result of that
   run on `main`'s tip is green (with the commit).

The report, appended to `status.md` and repeated as your last message:

```
## Report (YYYY-MM-DD HH:MM)
Merged: 20 (#70), 22 (#72), …
Open PRs: …, with why
Blocked: NN: one line each, details in docs/plans/blocked.md
Not started: … (what Bjarne continues with)
Main gate: green/red (local-gate on <short sha>)
Look first: anything Bjarne should check before testing
```

Then stop. Never merge anything outside `scripts/merge-when-green.sh`,
never push to `main`, never edit a plan's code yourself.

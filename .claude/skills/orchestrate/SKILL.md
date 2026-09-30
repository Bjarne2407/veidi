---
name: orchestrate
description: Main orchestrator for the Veidi build. Runs the plan graph from docs/plans/README.md with up to 4 plan leads in herdr tabs, reviews, merges on green, rebases dependents, logs to docs/plans/status.md and ends with a morning report. Run only from the main checkout, on Opus, in auto mode.
disable-model-invocation: true
argument-hint: "[--only NN,NN] (optional: restrict to these plans, e.g. for the dry run)"
---

# Orchestrate

You run the build unattended. Nobody answers questions tonight: anything
that needs Bjarne goes to `docs/plans/blocked.md` and you move on to other
work. Arguments: `$ARGUMENTS`.

## 0. Preconditions (stop and report if one fails)

- `herdr` works (`test "$HERDR_ENV" = 1`), you're in the main checkout on
  `main`, `git status` shows no staged changes, `gh auth status` is Bjarne2407.
- `docker compose ps` shows Postgres healthy (else `docker compose up -d --wait`).
- `git pull --ff-only`; CI on `main` is green (`gh run list --branch main -L 1`).

## 1. State: `docs/plans/status.md`

Create it if missing, otherwise resume from it. It is a local working file:
never commit it. Keep it current after every state change so a crash or
restart resumes exactly here.

```
# Build status
Updated: 2026-09-30 23:40

| Plan | State | Branch | PR | Agent | Round | Note |
|---|---|---|---|---|---|---|
| 01 | running | pr/01-srs | | lead01 | 0 | |

## Log
- 23:40 01 started (worktree .claude/worktrees/01-srs, agent lead01)
```

States: `waiting` (deps not merged) · `ready` · `running` · `review` ·
`fixing` · `merging` · `merged` · `blocked`. Every state change is one log
line: `- HH:MM NN <what happened>`.

## 2. Pick work

The graph and dependencies are the table in `docs/plans/README.md`
(including C1–C7 from `docs/plans/C-content.md`; 19 is never started, it
is with Bjarne). A plan is `ready` when every dependency is `merged`.
With `--only`, consider only those plans.

Keep at most 4 plans `running`/`review`/`fixing` at once. When a slot is
free, take the ready plan closest to the critical path
00 → 01 → 05 → 09 → 14 → 18; ties go app lane before content lane, then
lower number. If the night runs short, skip 17 first (cut order in
`docs/plans/README.md`).

## 3. Start a plan

```
slug=<NN-slug from the plan file name>; wt=.claude/worktrees/$slug
git fetch -q origin && git worktree add "$wt" -b "pr/$slug" origin/main
(cd "$wt" && pnpm install --frozen-lockfile && bash scripts/dev-db.sh)
herdr tab create --cwd "$(cd "$wt" && pwd)" --label "$slug" --no-focus   # → .result.root_pane.pane_id
herdr agent start lead<NN> --kind claude --pane <pane_id> -- --model opus --permission-mode auto
herdr agent prompt lead<NN> "/implement-plan <NN>"
```

Every `herdr agent prompt` that starts with a slash command can be left
unsubmitted (the command menu eats Enter). After each one, confirm the lead
started: `herdr agent wait lead<NN> --until working --timeout 30000`; if it
didn't, `herdr agent send-keys lead<NN> enter` and check again.

For content stages use `/content-stage <C-id>` instead of `/implement-plan`.
Log it, set `running`.

## 4. Watch

Loop until nothing is running or ready:

- `herdr agent wait lead<NN> --timeout 600000` on the busiest lead, then
  `herdr agent list` for all of them. Read a finished or blocked lead with
  `herdr agent read lead<NN> --source recent-unwrapped --lines 80`.
- A lead that ends with `PR: #<n>` → state `review`, run step 5.
- A lead that ends with `BLOCKED:` → state `blocked`, log the one-line
  reason, close its tab (step 7) but keep the worktree, pick other work.
- A lead in `blocked` herdr state is waiting at a prompt: read it. If it's a
  permission prompt for something the deny list forbids, answer no
  (`herdr agent send-keys lead<NN> esc`) and tell it to escalate. Never
  approve a destructive action.
- Rate limit text in a lead ("usage limit", "rate limit", "try again at"):
  don't restart it. Wait with `herdr agent wait … --timeout 900000` and
  check again; log once per hour at most. Your own rate limit: same, wait.
- A lead silent for 45 minutes while `working`: read its pane, log what it
  is doing; after 90 minutes, send `esc`, ask it for a status line.

## 5. Review

Run `/review-pr <n>` yourself (it runs four fresh Opus sessions and posts
the findings). Then:

- No blocking findings → state `merging`, step 6.
- Blocking findings and Round < 2 → Round +1, state `fixing`,
  `herdr agent prompt lead<NN> "/address-review <n>"`. When it answers
  `FIXED: #<n>`, review again (step 5).
- Blocking findings after Round 2 → `/escalate` equivalent: write the entry
  to `docs/plans/blocked.md` yourself, state `blocked`, keep the PR open.

## 6. Merge

`bash scripts/merge-when-green.sh <n>` is the only way to merge. If it
refuses because CI is red, prompt the lead: "CI is red on #<n>: fix it,
push, reply FIXED: #<n>", then retry. Twice red → escalate.

After a merge: state `merged`, log it, then step 7, then rebase every
running plan whose branch is behind: `herdr agent prompt lead<MM> "main
moved (#<n> merged). Rebase onto origin/main, rerun typecheck and tests,
push --force-with-lease, then continue."` Re-evaluate step 2.

## 7. Clean up a finished plan

```
herdr agent send-keys lead<NN> ctrl+c ctrl+c ; herdr tab close <tab_id>
git worktree remove .claude/worktrees/<slug> 2>/dev/null || git worktree prune   # merged plans only
docker compose exec -T postgres psql -U veidi -d veidi -c 'drop database if exists "veidi_<slug with _>"'
git branch -D pr/<slug> 2>/dev/null ; git pull --ff-only
```

## 8. Blocked questions

Format and rules are in `docs/plans/blocked.md` and `/escalate`. A blocked
plan never blocks unrelated plans. Contract changes are yours to land:
if the question is a contract change with an obvious answer and no
product impact, make it a tiny PR (`fix(domain): …`) through review and
merge, then resume the plan. Otherwise leave it for Bjarne.

## 9. Morning report

When nothing is `running` or `ready`, append to `status.md`:

```
## Morning report (YYYY-MM-DD HH:MM)
Merged: 01 (#12), 05 (#15), …
Open PRs: …, with why
Blocked: NN: one line each, details in docs/plans/blocked.md
Critical path: where it stands (00 → 01 → 05 → 09 → 14 → 18)
Main CI: green/red (run link)
Look first: anything Bjarne should check before restarting
```

Then stop. Never merge anything outside `scripts/merge-when-green.sh`,
never push to `main`, never edit a plan's code yourself.

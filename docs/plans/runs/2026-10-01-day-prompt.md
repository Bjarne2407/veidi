# Start prompt: day run, Thu 1 Oct 2026

Paste everything below the line into a fresh Claude Code session on Opus
in auto mode at the main checkout, after ticking `docs/plans/kickoff.md`.

---

/orchestrate

This is Veidi's day run after the last night run. Bjarne answered every
open blocked.md entry this morning and is testing the app by hand on this
laptop while you work (`pnpm dev` in the main checkout, port 3000). He
deploys with plan 19 this evening and shares the app with friends on
Friday. Finish what the night left open, in this order.

**Read first:** `CLAUDE.md`, `docs/plans/README.md`, `docs/decisions.md`,
`docs/plans/blocked.md` (the State lines Bjarne wrote today are the last
seven entries, from "orchestrator docs PRs #81 #82" down to "C8 minor
verbatim matches"), `docs/plans/runs/2026-10-02.md` (last night's log and
report) and `docs/plans/runs/2026-10-01-retro.md` (why the harness looks
the way it does). Every item below has a plan file; the plan file is the
spec, and blocked.md State lines and decisions rows win over it.

## Work order

At most 4 plans in `running`, `review`, `fixing` or `merging` (B4). When a
slot frees up, start the first plan in this list that is `ready`; if the
next one waits on a dependency, take the next ready one after it.

1. **#83, 18 e2e, fix round 3** (granted, "18 e2e · 08:09"). Restart a
   lead in the kept worktree `.claude/worktrees/18-e2e` with
   `/address-review 83`; don't create a new worktree. It adds the axe
   check on the 404 a learner gets at `/admin/reports` and a `rate_limit`
   assertion that matches how long those rows live. If the rows outlive
   the account, the fix in `src/server/auth` is plan 28's, not 18's.
   Then `/review-pr 83` and merge.
2. **#81** (plan 27's file) and **#82** (the files of plans 28, 29 and
   30): `/review-pr` once CI is green. Fix plan-text findings yourself in
   the kept worktrees `.claude/worktrees/docs-27-ui-follow-ups` and
   `.claude/worktrees/docs-28-29-plans`, review again, and merge on 0
   blocking. Both got one new commit this morning: plan 27 gained step 7
   (the admin nav links), and #82 gained plan 30. Both PRs edit the same
   lines of `docs/plans/README.md`, so the second one to merge needs a
   rebase: keep every row and the range `00`–`30`.
3. **28 security-audit** (after #82; its dependencies are merged).
   Security first: Bjarne wants the report before tonight's deploy.
4. **27 ui-follow-ups** (after #81 and 18): the seven steps in its plan
   file, the admin nav links included.
5. **29 learning-design** (after #82; its UI part only after 27).
6. **30 loading-hang** (after #82 and 18): find the rare loading-skeleton
   hang with a trace and fix a clear cause ("18 e2e · 07:10").

Never start 19; it is Bjarne's, this evening. Cut nothing: whatever isn't
finished is listed in the report.

Decided this morning and needing no work: the analytics metric
definitions stay as built, and C8's six minor verbatim matches stay
minor.

## Rules for today

The night prompt's rules still hold. One is wider today, by Bjarne's
answer in "orchestrator docs PRs #81 #82".

- Review rounds: no cap today, for every PR in this run. A round that
  finds something blocking is followed by a fix round and another review,
  until a round has 0 blocking findings. Nothing merges half fixed. E9
  itself is unchanged for later runs. Escalated items are notes for the
  reviewers.
- Leads find later decisions themselves (implement-plan Start 2). Don't
  brief them by hand beyond a one-line pointer.
- Leads run `bash scripts/ci-local.sh` and wait for CI before `PR:`.
  Review only a PR whose CI is green.
- blocked.md: only the main checkout's copy, never committed mid-run.
  Commit it once, in the end-of-run docs PR.
- Merge only with `scripts/merge-when-green.sh`, then confirm `MERGED`
  before any cleanup. One action per Bash call when the next one depends
  on it. The shell is zsh: quote variables, loops in `bash -c`.
- Ask a lead to rebase only when its PR is `CONFLICTING` or the merge
  changed shared config (package.json, contracts, schema, lint or test
  config).
- After any pause (usage limit, sleep): `git fetch` first. If the SSH
  agent refuses, 1Password is locked: notify Bjarne and wait. Never
  commit unsigned, never work around a denial.
- `.env.local` is denied to every tool; never name it in a command.
- A product, copy, legal or design question, a contract change, or a new
  dependency is an `/escalate`, never a guess. That holds with the round
  cap lifted too.
- Bjarne's `pnpm dev` runs in the main checkout on port 3000 against the
  main checkout's database. Don't stop it, don't run `scripts/dev-db.sh`
  or reset a database in the main checkout, and no lead runs an unscoped
  `pkill` (workerd, node, next). Leads use their own worktree's database
  and ports.

## State you start from

- `main` is clean and `docs/plans/status.md` is gone (last night's is
  archived as `docs/plans/runs/2026-10-02.md`). Start a fresh status.md
  with rows for 18, 27, 28, 29 and 30. Plan 28 reads that file to see
  which plans are open, so the `waiting` rows have to be there.
- Kept worktrees: `.claude/worktrees/18-e2e` (branch `pr/18-e2e`, PR
  #83), `.claude/worktrees/docs-27-ui-follow-ups` (#81) and
  `.claude/worktrees/docs-28-29-plans` (#82). Clean each up after its PR
  shows `MERGED`.

## Lessons from last night

- Editing a pull request's title doesn't re-run CI. Close and reopen the
  PR to get a fresh run.
- A lead whose herdr status is "done" may still be waiting on CI in a
  background shell. Read its pane before treating it as finished or
  closing its tab.
- The report lists every open blocked.md entry, the ones leads wrote
  included. Before writing it, list every entry whose State line isn't
  "decided" or "resolved" and check the report names each one.
- A script that writes State lines can put one entry's answer under
  another entry's question. After any scripted edit of blocked.md, read
  each changed entry's question and State line together.

## Before the report

Finish and clean up every worker first:

1. No lead running. Every plan is merged and cleaned up (worktree, tab,
   database, local branch), or blocked/parked with its PR open, its tab
   closed and its worktree kept.
2. One docs PR from a `pr/docs-run-2026-10-01-day` worktree with the main
   checkout's `docs/plans/blocked.md` and the run log
   (`docs/plans/status.md` copied to `docs/plans/runs/2026-10-01-day.md`),
   reviewed and merged. Then `git checkout -- docs/plans/blocked.md &&
   git pull --ff-only` in the main checkout.
3. `git status` on main is clean, `git worktree list` shows only the main
   checkout and kept blocked worktrees, CI on `main` is green.

Then write the report (orchestrate step 9) with: merged plans and PRs,
open PRs and why, every open blocked.md entry in one line each, what's
not started, main's CI run, plan 28's Critical and High findings in one
line each (fixed or open), and "Look first" for Bjarne before the deploy:
what changed on screen since this morning (the log-in sub-line, the
admin nav, the compact dictation panel, the home penguin bubble) and
anything plan 19 has to know.

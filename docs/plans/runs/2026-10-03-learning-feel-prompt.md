This is the learning-feel run of 2026-10-03: plans 48 to 51, built
next to the admin control room run (plans 45, 46, 47), all under one
orchestrator. Bjarne planned 48 to 51 in a separate session from his own
first-day event log; everything below is decided: build it, don't reopen
it. Goal: the contract PR and plans 48 to 51 merged to main next to
45 to 47, main's tip proven by the local gate, and a report.

If you are the orchestrator of the admin run that is already going: this
prompt adds to your run. Keep your status.md and log, add rows for the
contract PR, 48, 49, 50 and 51, and follow the order below. If you are a
fresh session: the admin run's state is in docs/plans/status.md (main
checkout, ignored by git); take it over as well and say so in the log.

Read first: CLAUDE.md, docs/plans/README.md, docs/decisions.md (P4, P5,
P6, P17, UX8 as amended on 2026-10-02), docs/plans/48-session-pacing.md,
49-petal-and-time.md, 50-first-lesson.md, 51-lesson-or-review.md
with its mockup, docs/plans/status.md, the main
checkout's docs/plans/blocked.md from "orchestrator branch protection on
main" down, and PR #139's review comments (gh pr view 139 --comments)
for what the reviewers already checked in the plans.

## State at start (check each against GitHub first)

- main is at ac2d928 or later: plan 44 merged (5ebd391), the plan files
  for 45 to 51 merged (874bfb9, ac2d928).
- Admin run: 45 running in .claude/worktrees/45-admin-shell-overview
  (lead45), 46 and 47 waiting for 45. Its log has two pauses from a
  locked 1Password and a Mac on battery; check both before you start
  anything.
- .claude/worktrees/19-hosting is Bjarne's hosting session's: don't
  touch it.
- Plan 51 got its mockup and rules on 2026-10-03 (PR #141, 7e85404)
  and is in this run.

## Order

At most 4 plans running, in review, fixing or merging at once (B4),
counting 45 to 47. File ownership must not overlap; the hook decides.
Plans 45 to 47 now say "Off limits:" instead of "Not owned:", so the
hook no longer treats src/components/**, src/contracts/** and e2e/** as
theirs.

1. The contract PR, landed by you as its own tiny PR (README, "Contracts
   are frozen"): worktree and branch pr/contracts-tile-typing (no plan
   number, so no plan owns it). `TILE_CORRECT_TO_TYPING` in
   src/contracts/progress.ts goes from 2 to 1, plus the reducer tests
   that count tile answers. Nothing else. Commit
   "feat(domain): one correct tile answer moves a card to typing" (P6,
   2026-10-02). pnpm test, the local gate, a correctness and tests
   review, merge with scripts/merge-when-green.sh, confirm MERGED, clean
   up.
2. Plan 48 session-pacing (coder opus): /implement-plan 48 as soon as
   the contract PR is merged. It can run beside 45. If its simulation
   step finds the 70% profile over two sessions of backlog in the first
   three weeks, the plan says /escalate: ask Bjarne directly if he is
   there, else blocked.md and park 48.
3. Plan 49 petal-and-time: after 48 and 46 are both merged (46 rewrites
   the admin streak query that 49 changes). Its UI changes the summary,
   so four lenses, design included, and screenshots.
4. Plan 50 first-lesson: after 49 is merged (it adds to 49's controller
   changes). Content step first; its screenshots and four lenses as the
   plan's Finish says.
5. Plan 51 lesson-or-review (coder opus): after 50 is merged. Four
   lenses, the design lens against docs/plans/51-lesson-or-review-mockup.html.

Plans 46 and 47 keep the order of the admin run. When 48 and 46 compete
for a slot, 46 goes first: 49 waits for both.

## Rules for the run

- Nothing merges half fixed; no review-round cap. Merge only with
  scripts/merge-when-green.sh, from the main checkout, and confirm MERGED
  before cleanup.
- Never remove a review:blocking label by hand.
- Reviews: one PR at a time or a per-PR ref (git fetch origin
  pull/<n>/head:refs/review/<n>). A lens that produced no LENS block is
  not a clean review.
- After a rebase of a reviewed PR, compare the owned files with the
  reviewed head; if they are identical, merge without another round.
- Read a lead's pane before you close its tab, and check its worktree
  with git status.
- A lead blocked by its permission classifier on a step this prompt
  approves: you may run that step yourself, log it in blocked.md, close
  that lead's tab and start a fresh lead to continue. Never prompt the
  denied lead to carry on. Anything not approved here is a hard stop for
  Bjarne.
- e2e only through scripts/e2e.sh (machine-wide lock, port per
  worktree); never kill another session's processes.
- Push hook judges the session cwd: cd in one Bash call, push in the
  next. Forks can't push: push for them.
- herdr: always herdr tab create --workspace w5. herdr agent read with
  --source visible. A lead that stopped on "API Error: 529 Overloaded"
  did nothing: prompt it again.
- After any pause: git fetch first. Refused ("agent refused operation")
  = 1Password locked: tell Bjarne, nothing commits or pushes meanwhile.
  Check power and load too (pmset -g batt, uptime): on battery or under
  heavy load, tests time out and runs freeze; tell Bjarne and run fewer
  plans at once rather than retry into timeouts.
- date +%H:%M for every log time. New product, copy, legal or design
  questions: ask Bjarne directly while he is there and write his answer
  as a State line; otherwise blocked.md, park that plan, move on.
- Agents may not push to production or run scripts/release.sh. Don't
  touch the main checkout's database or .env.local.

## Not in this run

- A deploy: separate session with Bjarne (scripts/release.sh).
- Plan 19, 38, C9b units 5 to 8, C9d.

## End of run (orchestrate step 9)

Every lead merged and cleaned up, or parked with its PR open, tab closed
and worktree kept. Run the full local gate once on main's tip in a fresh
worktree and log the result with the commit hash. One docs PR from
pr/docs-run-2026-10-03 with the main checkout's blocked.md, status.md
copied to docs/plans/runs/2026-10-03.md, and this prompt file. After it
merges: git checkout -- docs/plans/blocked.md, remove the untracked run
files that are now on main, git pull --ff-only.

Then the report, appended to status.md and as your last message: merged,
open PRs and why, open blocked.md entries, not started, the local gate
on main's tip, and "Look first" for Bjarne:
- Try the first session as a fresh guest on a preview (pnpm build &&
  pnpm preview): 4 screens to the first phrase, phrases in groups of up
  to 4, the second showing typed, at most one sound drill, "You can now
  say" before the summary.
- A second session the same day: no petal bloom; a session under 3
  minutes: "{n} more minutes for today's petal."
- Plan 48's simulation numbers (backlog per profile) from its PR body.
- Plan 51 on a phone: the two starts on home, the top bar label,
  Progress opening unit 1 to its lessons, a lesson page and its practice.

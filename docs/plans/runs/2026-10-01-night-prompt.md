# Start prompt: last night run, Wed 30 Sep → Thu 1 Oct 2026

Paste everything below the line into a fresh Claude Code session on Opus
in auto mode at the main checkout, after ticking `docs/plans/kickoff.md`.

---

/orchestrate

This is Veidi's last night run before the beta. Bjarne tests the app by
hand on this laptop on Thursday morning (`pnpm dev`), deploys it with
plan 19 on Thursday evening, and shares it with friends on Friday. Work
for that, in this order.

**Read first:** `CLAUDE.md`, `docs/plans/README.md`, `docs/decisions.md`
(rows dated 2026-10-01 are new: P4, P5, P10, P15, P16, A4, A12, E9, E10),
`docs/plans/blocked.md`, `docs/plans/runs/2026-10-01-handover.md` (state
and lessons) and `docs/plans/runs/2026-10-01-retro.md` (why the harness
changed today). Every item below has a plan file; the plan file is the
spec, and blocked.md State lines and decisions rows win over it. Where
the handover's work list differs from this prompt (it cut 17 first and
had no plans 22–24), this prompt wins.

## Work order

At most 4 plans in `running`, `review`, `fixing` or `merging` (B4). When a
slot frees up, start the first plan in this list that is `ready`; if the
next one waits on a dependency, take the next ready one after it.

1. **20 workers-db**: pg connection per request, proven by a guest
   session and a code save in `pnpm preview`. Unblocks 16, 18, 25 and
   the deploy.
2. **21 legal-export**, then **#53**: the L11 contract change (allowed in
   this plan only). After 21 merges, do its "After merge" section: rebase
   #53, drop its blocked.md hunk, set "Last updated", re-review if needed,
   merge. Both must be in before Friday.
3. **22 learning-pace**: one new lesson per timed session, sound drill
   after the lesson's sound note, typed-mode rotation, distractor tiles.
   Bjarne's main complaint from his first local run.
4. **23 save-login**: save prompt on an early end, the log-in screen, the
   invite-only message, the outbox flush before linking, settings open
   past the gate.
5. **16 admin-core** (after 20 and 23): invites and the public switch
   first, since friends get their links there on Friday; fresh admin
   sign-in after 12 hours.
6. **24 ui-pass** (after 22 and 23): wire what's built but unmounted, one
   credit and disclaimer wording (P16), bud flight and end chord, then the
   mockup pass with screenshots for the design lens.
7. **17 admin-analytics** (after 16). Not cut: the whole admin ships (P10).
8. **25 retention** (after 20): daily cron job, warning mail with the
   copy in the plan.
9. **18 e2e** (after 20 and 23): against the Workers preview, including
   the day-one gate.
10. **26 small-fixes**: sound notes, validation.md, version constant.
11. **C8 verbatim gaps** (`/content-stage C8`, from the main checkout as
    its section in `C-content.md` says).

Never start 19; it is Bjarne's, Thursday evening. Cut nothing: whatever
isn't finished stays for Bjarne in the morning, listed in the report.

## Rules for tonight (from the retro)

- Leads find later decisions themselves (implement-plan Start 2). Don't
  brief them by hand beyond a one-line pointer.
- Leads run `bash scripts/ci-local.sh` and wait for CI before `PR:`.
  Review only a PR whose CI is green.
- Review rounds per E9: a third round without asking when round 2 leaves
  at most 2 blocking findings, each raised before, none product, copy or
  legal. Escalated items are notes for the reviewers.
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
- A product, copy, legal or design question, a contract change outside
  21, or a new dependency is an `/escalate`, never a guess.

## Before the report

Finish and clean up every worker first:

1. No lead running. Every plan is merged and cleaned up (worktree, tab,
   database, local branch), or blocked/parked with its PR open, its tab
   closed and its worktree kept.
2. One docs PR from a `pr/docs-run-2026-10-02` worktree with the main
   checkout's `docs/plans/blocked.md` and the run log
   (`docs/plans/status.md` copied to `docs/plans/runs/2026-10-02.md`),
   reviewed and merged. Then `git checkout -- docs/plans/blocked.md &&
   git pull --ff-only` in the main checkout.
3. `git status` on main is clean, `git worktree list` shows only the main
   checkout and kept blocked worktrees, CI on `main` is green.

Then write the report (orchestrate step 9) with: merged plans and PRs,
open PRs and why, blocked questions in one line each, what's not started,
main's CI run, and "Look first" for Bjarne's manual test: the golden path
(first visit via an invite link, a guest session, the day-one gate,
saving with an email code from the `pnpm dev` log, progress, settings
with export and delete, reporting a phrase), plus anything that changed
what he should click.

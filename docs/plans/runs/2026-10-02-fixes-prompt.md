This is the fixes run of 2026-10-02, after the night run. The previous
orchestrator planned everything with Bjarne this morning and handed over;
no lead is running and nothing is to be restarted. Bjarne is awake and
deploys in a separate session after this run (he pushes production; agents
can't). Every question below is decided: build it, don't reopen it. Goal:
plan 37, the new merge gate (plan 39), the decided content fixes and plans
40 to 43 merged to main, main's tip proven by the local gate, and a
handover for the deploy session.

Read first: CLAUDE.md, docs/plans/README.md, docs/decisions.md,
docs/plans/blocked.md (main checkout's copy, uncommitted; read from "34
client-cleanup stale-tab delete server check" down, above all
"orchestrator morning decisions" and "orchestrator CI minutes and the
merge gate"), docs/plans/status.md (the table, the newest "## Handover"
section and the log from 10:12), docs/plans/runs/2026-10-02-ci-proposal.md
(the input for plan 39, uncommitted), then
docs/plans/runs/2026-10-02-night.md for the night's lessons.

## State at handover (check each against GitHub first)

- GitHub Actions: the account used up October's included minutes, so
  hosted jobs refused to start from 07:22 UTC. Bjarne upgrades to GitHub
  Pro before he starts you (about 940 minutes left for October). If a
  rerun is still refused ("recent account payments have failed or your
  spending limit needs to be increased"), stop and tell him; nothing can
  merge under the old gate without it.
- Plan 37: PR #120 (pr/37-postgres-18, head 1b91b65) is open, reviewed
  with 0 blocking, mergeable. Its two checks failed in 2 s for billing
  only. No lead tab; worktree .claude/worktrees/37-postgres-18 kept.
- Local Postgres: the one container already runs Postgres 18.6 on a fresh
  volume. Until #120 is merged and the main checkout is pulled, no
  checkout except the 37 worktree may run docker compose up, pnpm db:up,
  pnpm dev:up or scripts/dev-db.sh (their compose file says 17 and would
  break the container). That includes creating a new worktree with
  dev-db.sh. So #120 merges first.
- Main is at c99ad1c, ci and e2e green there. Uncommitted in the main
  checkout, all for your end-of-run docs PR: docs/plans/blocked.md,
  docs/plans/runs/2026-10-02-ci-proposal.md, this prompt file.
- .claude/worktrees/19-hosting is Bjarne's hosting session's: don't touch
  it. Its database went with the volume; it rebases onto main before it
  runs dev-db.sh (plan 37 step 6 d).
- Kept patch: .claude/review-assets/34-client-cleanup/notes-after-merge.patch
  (four test tightenings for plan 40).
- Not deployed yet. Nobody is invited.

## Hosted minutes: spend as few as possible in phase 1

Under the old gate every push to a PR costs about 18 hosted minutes and
every merge to main about 18 more. Until plan 39 is merged: push a fix
round only when every finding of that round is fixed, never push twice in
a row for one round, cancel a superseded run at once (gh run cancel), and
open no PR that can wait for phase 2. Log the minutes you believe you
used after each phase 1 merge. If phase 1 passes 400 minutes, stop and
tell Bjarne.

## Phase 1: under the old gate, one thing at a time

1. Plan 37: rerun #120's checks (gh run rerun 36978179898), merge with
   scripts/merge-when-green.sh, confirm MERGED, git pull --ff-only, clean
   up the worktree, branch and its database. Then say in your log that
   pnpm dev:up is safe in the main checkout again (Bjarne runs it; you
   don't touch the main checkout's database).
2. Plan 39 ci-local-gate, the plan file: write
   docs/plans/39-ci-local-gate.md from the proposal's "Exact changes for
   option 2" and the State line of "orchestrator CI minutes and the merge
   gate", as a docs PR from pr/docs-39-ci-local-gate. What is decided:
   - The local run is the merge gate, with proof: a script (the proposal
     calls it scripts/local-gate.sh) runs ci-local, gitleaks and the full
     Playwright suite, and writes the commit status local-gate only for a
     clean, pushed tree on the exact commit it tested. Docs-only changes
     (only docs/** and *.md) run format check and gitleaks; everything
     else, content and audio included, runs everything.
   - scripts/merge-when-green.sh merges on local-gate on the PR's head
     commit plus the PR title lint and no review:blocking label.
   - The hosted workflow runs on demand only (workflow_dispatch).
     scripts/release.sh starts it for the commit to release and moves
     production only on green ci and e2e there. No hosted run at the end
     of a night.
   - The option 1 part: the workflow also gets the change classes
     (docs-only: lint checks only; content-only: no e2e on a pull
     request; an on-demand release run always runs everything), with the
     pull request and push triggers off.
   - The guard: .claude/hooks/bash-guard.mjs denies hand-written commit
     statuses; only release.sh may start the hosted workflow (not leads).
   - The e2e run never reuses another worktree's server and never runs
     twice at once on the machine: a machine-wide lock and a per-worktree
     preview port in playwright.config.ts (this ends the 8799 clash).
   - No rebase-before-merge rule. The orchestrator runs the full local
     gate once on main's tip at the end of a run instead.
   - The skills change with it (implement-plan Finish, address-review,
     orchestrate step 6 and step 9, content-stage if it mentions CI) and
     CLAUDE.md Commands, .claude/rules/tests.md, lefthook.yml's header
     comment, docs/plans/README.md.
   - docs/decisions.md: draft the new wording of B5 and A16 and one new
     row, list old and new in the PR body, and ask Bjarne to approve the
     wording before the docs PR merges (he is awake; ask him directly).
   - Plan 38 also edits scripts/release.sh: 39 says so and 38 comes after.
   Owns with full repo-relative paths, "Off limits" under its own heading.
   Review it (three lenses), fix, merge, clean up the docs worktree.
3. Plan 39, the implementation: /implement-plan 39. Its own PR still has
   to pass the old gate (hosted ci green), because the new gate doesn't
   exist on main yet. Done when a throwaway test PR merges on local-gate
   with no hosted run, a hand-written status is refused by the guard, a
   dirty tree and a second unpushed commit are refused by the script.
   After it merges, no hosted run starts on a pull request or on a push
   to main: check that with the next PR. Then you start the hosted
   workflow once on main's tip (gh workflow run ci.yml --ref main, about
   17 minutes) as the plan's post-merge verify, so a broken on-demand
   trigger is found now and not in the deploy session; both jobs must be
   green. That is the only hosted run you start in phase 2.

## Phase 2: under the new gate, zero hosted minutes

At most 4 plans in running, review, fixing or merging at once (B4). File
ownership must not overlap. Plan files for 40 to 43 go through docs PRs
first (one per plan file, merged one at a time, README rows in number
order, range line to 00-43); start each lead when its own file merges.

4. Content fixes, one combined PR (decided): worktree and branch
   pr/C9-fix-decided, /content-stage C9 with a one-line pointer: it is a
   fix PR under the C9 section, commit "fix(content): decided fixes after
   C9", a fresh validation session per changed unit with a rerun line in
   validation.md, and the State lines to follow are these blocked.md
   entries:
   - "C9 b-unit-01 judgement findings": d01-05 goes live again, c01-3-07
     is deleted outright (nothing is deployed). If ids.lock.json or
     content:build refuses to drop an id, mark it removed: true instead
     and say so in the PR body.
   - "C9 copy after the lesson split": unit goals of units 6 and 11 take
     the curriculum.md wording quoted in the State line.
   - "C9 b-unit-02 judgement findings" and "C9 b-unit-02 goodbye
     wording": notes of c02-1-07 and c02-2-09 reworded, en of c02-2-09
     becomes "Thank you, bye!".
   - "C9 b-unit-03 judgement findings": c03-3-10 and shadow line 1 of
     u03-3 say the same seven-digit number, built from digits the lesson
     has introduced before that card.
   - "C9 c-unit-10 judgement findings": one note line on c10-2-16.
   - "C9 c-unit-11 judgement findings": en of c11-3-20 says
     "anniversary", its note says Estonian says birthday.
   - "C9 c-unit-12 judgement finding": c12-1-17 before c12-1-16 and
     c12-3-19 before c12-3-18.
   Unit 04 stays as merged. No other card changes.
5. Plan 40 settings-offline-line: the "Logging out needs a connection.
   Try again when you're online." message becomes a line under the Log
   out row inside the Account panel, the bottom bar goes ("34
   client-cleanup offline message placement", A; the string is approved,
   word for word). It may add the optional prop to SettingsPage (and
   SettingsTapRow if needed). It also lands the four test tightenings
   from the kept patch. UI PR: screenshots at 375 px, light and dark, and
   the design lens.
6. Plan 41 mail-cap-hardening: the two security notes on #116 (gh pr
   view 116 --comments, the security lens): the route's CSRF check runs
   before the send budget and counters are spent on the mailed path, and
   the invite cookie is read through the invite route's schema (1 to 64
   characters, no NUL). No change to limits, answers or copy.
7. Plan 42 wrangler-flags: workers_dev: false and preview_urls: false at
   the top level of wrangler.jsonc. The lead reads the current Cloudflare
   docs for both keys first. Needed before inviting.
8. Plan 43 harness-chores: a .venv line in .prettierignore; the content
   name grep leaves out validation.md; the ownership hook doesn't count
   "Off limits" bullets as owned (blocked.md "36 dev-commands
   package.json hook", C); the content-stage skill learns C9 (stage and
   unit arguments, fix PRs, the venv, the rerun line).

## Rules for the run

- Nothing merges half fixed; no review-round cap. Merge only with
  scripts/merge-when-green.sh and confirm MERGED before cleanup.
- Never remove a review:blocking label by hand. A finding that misreads a
  plan-only docs PR as the implementation gets one sentence under the plan
  header, then review again.
- Reviews: one PR at a time or a per-PR ref (git fetch origin
  pull/<n>/head:refs/review/<n>). A lens that produced no LENS block is
  not a clean review.
- After a rebase of a reviewed PR, compare the owned files with the
  reviewed head; if they are identical, merge without another round.
- Read a lead's pane before you close its tab, and check its worktree
  with git status: a lead may still be applying review notes.
- A lead blocked by its permission classifier on a step this prompt or a
  State line approves: you may run that step yourself, log it in
  blocked.md, close that lead's tab and start a fresh lead to continue.
  Never prompt the denied lead to carry on. Anything not approved here is
  a hard stop for Bjarne.
- A test-only fix to a merged plan's own files may be a second PR under
  that plan's plan file (branch pr/NN-<what>), no new plan file.
- Until plan 39 is merged: before each e2e run a lead checks lsof -i
  :8799 and waits while another worktree's preview listens.
- Push hook judges the session cwd: cd in one Bash call, push in the
  next. Forks can't push: push for them.
- herdr: always herdr tab create --workspace w5. herdr agent read with
  --source visible. A lead that stopped on "API Error: 529 Overloaded"
  did nothing: prompt it again. A slash command prompt may need
  herdr agent send-keys <lead> enter.
- After any pause: git fetch first. Refused = 1Password locked: tell
  Bjarne, nothing can be pushed or committed meanwhile.
- date +%H:%M for every log time. New product, copy, legal or design
  questions: ask Bjarne directly while he is there, write his answer as a
  State line; otherwise blocked.md, park that plan, move on.
- Agents may not push to production or run scripts/release.sh. Don't
  touch the main checkout's database or .env.local.

## Not in this run

- The deploy: a separate session with Bjarne. scripts/release.sh then
  starts the one hosted run (about 17 minutes).
- The Cloudflare WAF rate-limiting rule (item 1 of "For Bjarne" in PR
  #116): guided in the deploy session, before inviting.
- Plan 38 post-deploy-check: after the first deploy, and after 39.
- C9b units 5 to 8 and C9d: after the beta week, only on Bjarne's go.
- The R18 follow-up with the server check on DELETE /api/account, and
  DEPLOY_ENV without a default: before the public launch.

## End of run (orchestrate step 9)

Every lead merged and cleaned up, or parked with its PR open, tab closed
and worktree kept. Then run the full local gate once on main's tip from
the main checkout's commit (in a fresh worktree, not in the main
checkout) and log the result with the commit hash. One docs PR from
pr/docs-run-2026-10-02-fixes with: the main checkout's blocked.md;
status.md copied to docs/plans/runs/2026-10-02-fixes.md; this prompt
file; docs/plans/runs/2026-10-02-ci-proposal.md. After it merges: git
checkout -- docs/plans/blocked.md, remove the two untracked run files
that are now on main, git pull --ff-only.

Then the report, appended to status.md and as your last message: merged,
open PRs and why, open blocked.md entries, not started, the hosted
minutes you believe were used, the local gate result on main's tip, and
"Look first" for the deploy session:
- The commit to release and its local-gate proof. release.sh starts the
  hosted ci and e2e for it; production moves only if both are green.
- The Cloudflare WAF rule before inviting; the first three "Notes for
  plan 19" in docs/audits/2026-10-01-security.md (Bjarne says Worker
  secrets and DEPLOY_ENV are done: /dev/kit must answer 404 after the
  deploy).
- wrangler.jsonc flags merged (plan 42) or not.
- Sign-in codes: one per 60 seconds, 5 an hour, 10 a day per address.
- The privacy page (plan 33) read once before inviting.
- GitHub Education application: approved or pending.
- Plan 38 after the first deploy; C9b units 5 to 8 and C9d after the
  beta week.
- Local: pnpm install and pnpm dev:up before pnpm dev (Postgres 18, the
  local data is gone; the invite line is in plan 37 step 6).

/orchestrate This is the night run of 2026-10-02, continuing the day run of
2026-10-01. The previous orchestrator handed over at 01:20 at
Bjarne's request. Leads are still running; you take over, you don't
restart anything. Bjarne sleeps until the morning and deploys himself
after the run (he pushes production; agents can't). Every question for
tonight is decided: run to the end without waiting for him. Goal: every
plan below merged to main by the morning, or parked with its PR open and
a one-line reason.

Read first: CLAUDE.md, docs/plans/README.md, docs/decisions.md,
docs/plans/blocked.md (main checkout's copy, uncommitted; every entry is
decided; read today's from "28 security-audit deploy-preconditions" down,
above all "orchestrator night run approvals"), docs/plans/status.md (the
table, the newest "## Handover" section and the log), then
docs/plans/runs/2026-10-02.md for the last night run's lessons.

## State at handover (check each against GitHub and the panes first)
- Docs PR #105 (full Owns paths in plans 32, 33, 37, 38; "Off limits"
  under its own heading, so the ownership hook stops misreading them) is
  in review. On 0 blocking: squash, rebase, merge, clean up the
  docs-owns-paths worktree, then tell lead32 "main moved (#105 merged).
  Follow implement-plan's Rebase request, then resume." lead32 (tab
  w5:t2F) is paused on that (blocked.md "32 mail-cap ownership hook"),
  with uncommitted half-step work in its worktree.
- lead33 (tab w5:t2E): PR #104, wording approved; it is adding the
  objection-paragraph change and "pseudonymized" and will reply FIXED:
  #104. Review it; it merges only after 32, rebased, with the counter
  sentence copied from L8 on main.
- leadc9a (tab w5:t2D): C9a PR #106, fixing a red CI job. Review it when
  green; it must merge before Friday 06:00 (blocked.md "C9
  content-refactor item moves").
- Docs PR #90 (plan 34 file), fix round 15 at head 4f13618, in review.
  On 0 blocking: squash, rebase, merge, clean up
  docs-34-client-cleanup, start lead34 (/implement-plan 34).
- A review fork of the previous session may still post comments on #105,
  #104 and #90; the newest round on each PR counts.
- Merged: 19 (#102), 30 (#100), 31 (#99), 35 (#101), 36 (#103) and the
  plan files 32-38 and C9.

## Order for the night
1. #105, then lead32 resumes. 32, 33, C9a, 34 (after #90).
2. After C9a merges: /content-stage C9b note-check, then C9b units 1-8
   one at a time in unit order, and C9c units 9-12 one at a time; one
   C9b and one C9c unit may run side by side (Bjarne kept the plan's
   pace: expected by morning C9c done, C9b about unit 4-5). The C9
   section of docs/plans/C-content.md says branches (pr/C9-b-unit-NN …),
   worktrees and order. The content-stage skill only lists C1-C8: after
   the slash command send the lead a one-line pointer to its C9
   subsection, stage and unit. C9d after C9b and C9c.
3. 33 merges after 32. 33 and 34 need no further wording OK (approved).
4. Last: plan 37 postgres-18, once every other lead is merged or parked
   (C9 units still queued count as parked for this purpose: stop starting
   new C9 units, let running ones finish, then 37). Bjarne approved it
   ("orchestrator night run approvals", item 3). It wipes every local
   database; dev-db.sh recreates the worktree ones. After 37 merges, C9
   units continue.
5. 38 waits for the first deploy (Bjarne, morning): not tonight.

## Rules for the night
- No review-round cap; nothing merges half fixed. All plans may run in
  parallel; file ownership must not overlap.
- Merge only with scripts/merge-when-green.sh and confirm MERGED before
  cleanup. After a merge that changes package.json, the lockfile, lint or
  test config (32 changes eslint/veidi-plugin.mjs), src/contracts or the
  schema: send running leads the implement-plan Rebase request.
- Never remove a review:blocking label by hand (refused as a CI bypass).
  A finding that misreads a plan-only docs PR as the implementation is
  answered with one sentence under the plan header, then review again.
- Run review-pr one PR at a time, or fetch into a per-PR ref
  (`git fetch origin pull/<n>/head:refs/review/<n>`): parallel reviews
  raced on FETCH_HEAD and two rounds had to be voided.
- Docs PRs all edit docs/plans/README.md: squash the branch to one commit
  (git reset --soft $(git merge-base HEAD origin/main)) before rebasing,
  keep every row in number order and the highest range, drop a stale
  "C1-C8" row; merge docs PRs one at a time.
- Ownership hook: it counts every backticked path in a plan's "## Owns"
  up to the next "##" heading, and a bare file name means the repo root.
  A plan file you write or fix uses full repo-relative paths in Owns and
  puts "Off limits" under its own heading. A lead blocked by the hook on
  a path its plan clearly owns gets a docs PR with the full path.
- Push hook judges the session cwd: cd into the worktree in one Bash call,
  push in the next, never in parallel. Forks can't push: push for them.
- herdr: always `herdr tab create --workspace w5 ...`. Leads don't always
  print an exact "PR: #n" line: when a lead goes idle, read its pane. A
  lead that stopped on "API Error: 529 Overloaded" did nothing: prompt it
  again. `herdr agent read` with --lines fails while a lead works: use
  --source visible.
- After any pause: git fetch first. Refused ("could not read from remote
  repository") = 1Password locked; Bjarne is asleep: log it, retry every
  30 minutes, nothing can be pushed or committed meanwhile.
- Use `date +%H:%M` for every log time.
- Plan 19 is merged; agents may not push to `production` or run
  scripts/release.sh. Don't touch the main checkout's database or
  .env.local (except that plan 37 recreates the shared volume, approved).
  Escalate new product, copy, legal and design questions to blocked.md,
  park that plan and move on.

## End of run (orchestrate step 9)
Every lead merged and cleaned up, or parked with its PR open, tab closed,
worktree kept. One docs PR from pr/docs-run-2026-10-02-night with: the
main checkout's blocked.md; status.md copied to
docs/plans/runs/2026-10-02-night.md (it holds the day run's log too);
this prompt file; the docs/product.md lesson-floor sentence ('29
learning-design open items'); and the R18 note in
docs/audits/2026-10-01-security.md ('34 client-cleanup R18 residuals',
decided B: the residual cases named in plan 34 are known limits for the
beta, a follow-up plan closes them before the public launch). After it
merges: `git checkout -- docs/plans/blocked.md && git pull --ff-only`.
Then the report, appended to status.md and as your last message: merged,
open PRs and why, open blocked.md entries, not started, main CI, and
"Look first" for Bjarne's morning:
- Local: plan 37 recreated the database volume: run `pnpm install` and
  `pnpm dev:up` before `pnpm dev`.
- Cloudflare WAF rate-limiting rule (L1 of "32 mail-cap design"), set in
  the dashboard before inviting anyone.
- DATABASE_URL stays a Worker secret; the first three "Notes for plan 19"
  in docs/audits/2026-10-01-security.md before go-live (DEPLOY_ENV=
  production at build and runtime; /dev/kit must answer 404).
- wrangler.jsonc: workers_dev: false and preview_urls: false at the top
  level (open review note from plan 19, small follow-up).
- Plan 32's PR body "For Bjarne": the 30-minute gap between our budget
  reset and Brevo's.
- Plan 38 (after the first deploy) adds `release.sh --no-check`.
- Follow-ups for after the beta: the ownership hook fix (blocked.md "36
  dev-commands package.json hook", C); DEPLOY_ENV without a default
  ('28 security-audit deploy-preconditions', B); R18 residuals; the
  content-stage skill learning C9.
- C9 units still open: they keep merging until Bjarne says invites are
  out, then each waits for his OK ("orchestrator night run approvals",
  item 4).
- Before inviting: 32 and 33 merged (invite-only gate, privacy page).

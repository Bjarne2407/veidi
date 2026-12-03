You take over the orchestrator of the 2026-10-04 morning follow-ups as its
main orchestrator. The previous orchestrator (tab w5:t42) ran the night
and handed over at Bjarne's request; it stops acting now. You drive every
lead from here. Don't restart anything that is running.

Read first: CLAUDE.md, .claude/skills/orchestrate/SKILL.md, then
docs/plans/status.md (main checkout, gitignored: the table, the whole log;
the night's report and the "Follow-ups" section at the end are today's
state), the main checkout's docs/plans/blocked.md from "57 unit-tests
test-out review peak" down, and the two plan files still running:
docs/plans/61-unit-test-follow-ups.md and docs/plans/62-content-follow-ups.md.
The night's run log is on main as docs/plans/runs/2026-10-03.md.

## State at handover

main d3e199d, clean except the untracked docs/plans/runs/2026-10-04-
morning-handover-prompt.md (this file) and the main checkout's modified
docs/plans/blocked.md. Every plan of the night run is merged (51, all 12
units and the fit check, 56, the contract PR, 57, 58 with 59, 60, 46, 47,
52). Local gate on main's tip c2b8d12: success (full, 83 e2e).

Bjarne is awake. He decided all eight open entries this morning (State
lines in blocked.md, "(Bjarne, 2026-10-04)"); docs PR #182 put them into
plans 61 and 62 and amended P19 and P4 (2026-10-04). The release is his
(scripts/release.sh), never yours; ask him whether he releases before or
after 61 and 62.

| Plan | Lead (tab) | Worktree, database | State |
|---|---|---|---|
| 61 unit-test-follow-ups | lead61 (w5:t4D) | .claude/worktrees/61-unit-test-follow-ups, veidi_61_unit_test_follow_ups | running, /implement-plan 61, started about 09:35 |
| 62 content-follow-ups | lead62 (w5:t4E) | .claude/worktrees/62-content-follow-ups, veidi_62_content_follow_ups | running, /implement-plan 62 (content: fresh coder and validation sessions, content:build only) |

They share no path (checked with the hook's parser). Both end with
`PR: #<n>` and `GATE-READY: <sha>` and wait for "your gate turn". Two
gate slots are fine (one each); go back to one at a time if load passes
about 30. 61 has four lenses (correctness, security, tests, design; it has
UI and screenshots in .claude/review-assets/61-unit-test-follow-ups/). 62
has three lenses on the content diff (without public/audio and
src/generated), like the plan 55 units.

Also running: `pnpm dev:up` in the main checkout (next dev on
localhost:3000, Bjarne tests on it; the local dev database `veidi` has
signup_mode public, local only). Leave it running unless Bjarne asks.
Login codes are printed in its log because there is no Brevo key locally:
the previous session's log is
<scratchpad>/dev.log;
grep it for "Your Veidi code".

## How the night worked (keep doing it)

- Helper scripts in
  <scratchpad>/
  (copy them into your own scratchpad):
  - review.sh <pr> <plan path> <NN> <content|full> <lens…>: runs the lenses
    in parallel and prints `DIR <dir> head <sha>` and the BLOCKING counts.
    `BRANCH=pr/<slug>` overrides the gh lookup; `MORE_SHOTS=<dir>` adds a
    second screenshot folder for the design lens. You post each lens as a
    PR comment "### Review: <lens> (round n)" with "Reviewed head <sha>."
    and set or clear `review:blocking`.
  - gatewatch.sh <pr>…: exits when a PR's head has a local-gate status.
  - watch.sh <lead>…: fires on any marker still on screen, so it gives
    false alarms on old lines. Better: an until-loop on `herdr agent read
    <lead> --source visible` for the marker you expect AND the agent not
    `working` (see status.md's last entries for the form).
  - Run them with /bin/bash in the background (Bash run_in_background).
- Before merging a head the reviewers didn't see, compare it:
  `git range-diff <old>~n..<old> origin/<branch>~n..origin/<branch>`; a
  content rebase may only differ in src/generated/content.ts.
- Merge only with `bash scripts/merge-when-green.sh <n>` from the main
  checkout (cd there in its own Bash call first), then check
  `gh pr view <n> --json state` is MERGED, `git pull --ff-only`, then
  step 7's cleanup one command per Bash call.
- A lead that stops on a question it may not decide: if it is a file
  outside its Owns that no open plan owns and the change is mechanical,
  you decide A and write the State line "decided by the orchestrator";
  product, copy or design questions go to Bjarne (he is awake: ask him in
  plain words with an example and A/B options, then write his State line).
- The push hook rejects a command whose text has "push" and "main"
  together: write "force-with-lease your branch".
  (Note, 2026-12-03: this was a false positive. The guard matched the
  words in the text of a prompt sent to a lead, not a real push. Real
  pushes to `main` stayed blocked throughout.)
- GitHub's API answered 503 for a few minutes at 00:43: retry, never
  bypass. All background watchers were killed once at about 01:58 (cause
  unknown): if your watchers die, restart them and check the leads.
- Panes can sit on a subagent view ("Message @general-purpose…"): read
  before prompting; `esc` returns to the main view of an idle lead.

## Notes for 61 and 62

- 61 changes the gate (every earlier unit) and test-out (started units
  too): its simulation output before and after goes in the PR body (step
  6). Bjarne found the test-out gap himself on localhost; after 61 merges
  tell him he can try it there.
- 62 adds "Terviseks!" to u01-1 (13 live, groups 4, 3, 3, 3); it must
  update e2e/lesson-intro.test.ts and e2e/accounts.ts (playLessonOne
  allows only three intro screens today). The unit 11 entry numbers
  dialogue lines as the validator did; plan 62 says to match the quoted
  text, not the index.
- Open for later, not in 61 or 62: spreading test-out cards out (P19
  follow-up, Bjarne 2026-10-04: decided later). For "Look first": the
  #177 accessibility notes (test start's accessible name, the count read
  twice), plan 52's listen-once check, 56's production check after the
  release.

## End of run

When 61 and 62 are merged and cleaned up: the full local gate once on
main's tip in a fresh detached worktree (gate-main), then one docs PR from
pr/docs-run-2026-10-04 with the main checkout's blocked.md, status.md
copied to docs/plans/runs/2026-10-04.md and this prompt; after it merges
`git checkout -- docs/plans/blocked.md`, remove the untracked run files now
on main, `git pull --ff-only`. Then the report (orchestrate step 9) to
Bjarne.

Start by logging the takeover in status.md (date +%H:%M), git fetch,
`uptime`, reading lead61's and lead62's panes, and starting your watchers.

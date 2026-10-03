# 58 unit-test-screens

Wave 15 · depends on 57 (stacked: starts on 57's branch once its steps 1 to 4 are pushed, see Order) · lane `domain + ui` · branch `pr/58-unit-test-screens` · coder `sonnet`

Includes plan 59 (Bjarne, 2026-10-03): `docs/plans/59-listening-off-and-dont-know.md`
is built in this plan's branch and PR, never on its own. Its Goal, its
decided list (UX11), Read first, Steps, Finish and Done when apply here
as written; the step order and the owned paths are the ones below.

## Goal

Plan 57 makes the unit test and the test-out work in the domain and the
session controller. This plan gives them their screens: home offers the
test when a unit is learned, the test has an intro, a counted top bar
and a result, Progress shows each unit's test and a "Test out" on units
not started, and the first visit has a small way in for learners who
already know some Estonian.

Decided by Bjarne on 2026-10-03 (decision P19, P5 as amended that day);
nothing in this list is reopened:

- The reference is `docs/plans/58-unit-test-screens-mockup.html` (round
  9). It adds to round 8 (plan 51) and draws no minutes picker.
- Home: when `testStatus` offers a gate test not tried today, the start
  that round 8 gives "New lesson: {title}" is "Unit {n} test" with
  "20 phrases · 16 to pass" under it, as the accent; the review start
  stays as plan 51 has it. Tried today: no test start, and the sub line
  is "Unit {n} test again tomorrow." followed by the review count line
  `home-copy.ts` would show.
- Intro screens before a test, as in the mockup: from home or Progress
  (gate) with the kicker "Unit {n} test", the unit's title and its text;
  from Progress or the first visit (test-out) with the kicker "Test
  out". "Start the test" starts `/session?kind=test&unit={n}&mode=…`;
  the back icon goes where the learner came from.
- The test session: the top bar says "Unit {n} test" left of the meter
  and "{x} of 20" right of it, in place of the bud; the meter fills by
  answers over 20. Feedback after each answer as in a review. The close
  icon ends the test without a result (plan 57: no attempt).
- The result replaces the summary for a test, four cases as in the
  mockup: passed ("Passed", "Unit {n+1} is open.", the missed phrases,
  "Home" and "Start unit {n+1}"), not yet ("Not yet", the missed
  phrases, "Home"), test-out passed ("Unit {n} done", the saved count
  and when they come back, "Home" and "Test out of unit {n+1}" while
  that test-out is open), test-out not yet ("Nothing is saved.",
  "Home"). Scores with a typo show halves ("17.5 of 20"). The missed
  list shows at most 3 phrases with "({k} more below)" and the rest
  under it when scrolled.
- Progress: a unit whose lessons are all introduced shows a "Unit test"
  row under its lessons: "To pass: 16 of 20" with "Start" while
  offered, "Passed, {x} of 20" once passed, "Again tomorrow" after a
  failed try today. A locked unit says "Opens after the unit {n} test"
  (was "Opens when unit {n} is 70% steady"). Each unit with no lesson
  introduced and an open test-out has a "Test out" button; the unit
  that is passed says "Unit {n}, passed" under its title.
- First visit: under its two buttons, "Already know some Estonian?
  Test out of unit 1", a link-styled button that makes a guest as
  "Start" does and opens the test-out intro of unit 1.
- Copy is the mockup's, all of it listed in its second paragraph.
  Anything else is missing copy: `/escalate`.

Not part of this plan: the domain and the controller of the unit test
(plan 57), the summary's look for lessons and reviews, the admin,
sounds for passing.

## Order

The orchestrator creates this plan's worktree from `origin/pr/57-unit-tests`
once 57's steps 1 to 4 (`unitTest`, `testStatus`, the reducer, the `test`
session kind) are pushed, while 57 is still open.

- Phase A, on 57's branch: 58 steps 1 to 4, then 59 step 1 (the setting)
  and 59 step 4 (the buttons, the sheet and the Settings row as
  components with props; the session wiring waits for phase B). Nothing
  in phase A touches a file plan 57 owns; the ownership hook refuses it.
- After 57 merges: rebase onto `origin/main` (take main's side on 57's
  files; this branch never changed them), rerun the phase A verifies.
- Phase B: 59 step 2 (planner and unit test without listening), 59 step 3
  (the controller and the session wiring), then the two e2e steps, 58
  step 5 and 59 step 5.
- Then the Finish below, one local gate, one PR.

If 57 is not merged when phase A is done, stop with
`PARKED: phase A done, waiting for 57` and wait for the orchestrator.

## Owns

- `src/components/home/home.tsx`, `src/components/home/home-copy.ts`,
  `src/app/_learner/home-screen.tsx`, `src/app/_learner/home-stats.ts`
  and their tests.
- `src/components/home/first-visit.tsx`,
  `src/app/_learner/start-screen.tsx` and their tests.
- `src/app/session/session-loop.tsx`, `src/app/session/session-step.tsx`,
  `src/app/session/session-progress.ts`, `src/app/session/session-end.tsx`
  and their tests; new `src/app/session/test-intro.tsx` and
  `src/components/test/test-result.tsx` with tests.
- `src/components/exercise/exercise-top-bar.tsx` and its test (the
  count).
- `src/app/progress/progress-view.ts`,
  `src/components/progress/unit-row.tsx`,
  `src/components/progress/lesson-list.tsx`,
  `src/components/progress/progress-copy.ts`,
  `src/components/progress/progress-types.ts`,
  `src/components/progress/__fixtures__/progress-fixtures.ts` and their
  tests; new `src/components/progress/unit-test-row.tsx` with its test.
- `src/app/dev/screens/` (new states).
- New `e2e/unit-test.test.ts`; `e2e/session.ts` only to answer a test
  and to tap plan 59's new buttons.
- Plan 59's paths that plan 57 doesn't own:
  `src/client/device-settings.ts`, `src/client/use-device-settings.ts`
  and their tests; `src/app/session/card-step.tsx`,
  `src/app/session/sound-step.tsx`, `src/app/session/dialogue-step.tsx`
  and their tests; `src/components/exercise/word-tiles-card.tsx`,
  `src/components/exercise/typing-card.tsx`,
  `src/components/exercise/cloze-card.tsx`,
  `src/components/exercise/dictation-card.tsx`,
  `src/components/exercise/check-bar.tsx`,
  `src/components/exercise/sound-drill-card.tsx`,
  `src/components/exercise/listening-quiz.tsx`,
  `src/components/exercise/shadowing-card.tsx`,
  `src/components/exercise/answer-result-sheet.tsx`,
  `src/components/exercise/feedback-sheet.tsx` and their tests and
  demos; new `src/components/exercise/listening-off-sheet.tsx` with its
  test; `src/components/settings/sessions-group.tsx`,
  `src/components/settings/settings-page.tsx`,
  `src/app/settings/settings-entry.tsx` and their tests; new
  `e2e/listening-off.test.ts`.

Off limits: everything else. By name: `src/contracts/**`, `content/**`,
`src/server/**`, `src/client/sound.ts`, `src/app/globals.css` (no new
token), and `src/domain/**` and `src/client/**` apart from the paths
listed in this section and the next. Nothing from the mockup's `<head>`
is ported (L6).

## Owns after 57 merges

Phase B only, once plan 57's worktree is gone (they are 57's while it is
open, so they are not in "Owns"): `src/domain/planner.ts` and
`src/domain/planner*.test.ts`, `src/domain/unit-test.ts` and its test,
`src/client/session-controller.ts` and its tests, each only for plan
59's step 2 and 3.

## Read first

- `docs/plans/58-unit-test-screens-mockup.html` in a browser and as
  source; `docs/plans/51-lesson-or-review-mockup.html` for what stays.
- `docs/decisions.md` P5, P17, P19, UX5.
- `docs/plans/57-unit-tests.md` (`testStatus`, the `test` session kind,
  what the controller records).
- `src/app/_learner/home-screen.tsx`, `src/components/home/home.tsx`,
  `src/app/session/session-loop.tsx`, `src/components/progress/*.tsx`,
  `src/components/home/first-visit.tsx`.
- `node_modules/next/dist/docs/` on `useSearchParams` before step 2.
- `.claude/rules/ui.md`, `.claude/rules/tests.md`.

## Steps

1. Home offers the test → verify: component tests for the test start
   (accent, "20 phrases · 16 to pass", goes to the gate intro), for "Unit
   {n} test again tomorrow." with only the review, and a `home-stats`
   test mapping progress fixtures (unit learned, no test; failed today;
   passed) to those states.
2. Intro, top bar and the result → verify: tests for both intros (kicker,
   title, where "Start the test" and the back icon go), the top bar's
   label and "{x} of 20", the meter over 20, the four results with their
   buttons and links, "17.5 of 20", the missed list's first 3 and "({k}
   more below)"; a `session-loop` test that a test round ends on the
   result, not the summary, and that closing mid-test goes home with no
   result.
3. Progress → verify: view-model and component tests for the "Unit test"
   row in its three states, "Opens after the unit {n} test", "Test out"
   only on units with no lesson introduced and an open test-out, and
   "Unit {n}, passed".
4. First visit → verify: a test that the link makes a guest and opens
   the unit 1 test-out intro, and that "Start" is unchanged.
5. E2E: a fresh guest at 375 × 812 uses the first visit's link, passes
   the unit 1 test-out with every answer right, sees "Unit 1 done", taps
   "Test out of unit 2", leaves that test after 2 answers, and on
   Progress finds unit 1 passed and unit 2 with "Test out"; axe has
   nothing serious on the intro, the test and the result → verify:
   `bash scripts/e2e.sh e2e/unit-test.test.ts` green in both projects;
   the full suite in the local gate. `/dev/screens` has `home-test`,
   `home-test-tomorrow`, `test-intro`, `test-question`, `result-pass`,
   `result-fail`, `result-out-pass`, `result-out-fail`,
   `progress-tests`, `first-visit-test-out`.

## Finish (adds to implement-plan)

Screenshots from `pnpm build && pnpm start` into `<main
checkout>/.claude/review-assets/58-unit-test-screens/`: at 375 × 812,
light and dark, every `/dev/screens` state named in step 5 and plan 59's
Finish list; at 1280 × 800, light, `desktop-home-test`. The review runs
four lenses, the design lens against this plan's mockup and, for plan
59's links and sheet, round 5.

## Done when

- Home, the intro, the test, the four results, Progress and the first
  visit match the mockup (steps 1 to 4).
- A guest can test out of unit 1 from the first visit (step 5).
- Plan 59's Done when, all of it.
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns" and "Owns after 57 merges".
- The local gate is green on the pushed head and the four-lens review
  has no blocking findings.

## Commits

1. `feat(ui): home offers the unit test when a unit is learned`
2. `feat(app): the unit test has an intro, a counted top bar and a result`
3. `feat(ui): progress shows each unit's test and test-out`
4. `feat(ui): the first visit can test out of unit 1`
5. `feat(client): a device setting turns listening exercises off`
6. `feat(ui): the buttons, the listening-off sheet and the settings row`
7. `feat(domain): no listening exercises while listening is off`
8. `feat(app): "I don't know" and "Can't listen now" in the session`
9. `test(test): e2e for a test-out from the first visit`
10. `test(test): e2e for listening off and "I don't know"`

Ten commits, above implement-plan's 3 to 8: two plans in one PR
(Bjarne, 2026-10-03).

PR title: `feat(ui): unit tests and test-out, listening off and "I don't know"`.

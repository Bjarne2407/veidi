# 61 unit-test-follow-ups

Wave 16 · depends on 57, 58 (merged) · lane `domain + ui` · branch `pr/61-unit-test-follow-ups` · coder `opus`

## Goal

Bjarne's decisions of 2026-10-04 on the unit tests (blocked.md "57
unit-tests gate after a test-out", "58 unit-test-screens · 04:20", "58
unit-test-screens stale test link", "51 lesson-or-review · 02:20", and
P19 as amended 2026-10-04):

- A unit's lessons open only once every earlier unit is passed (gate or
  test-out). Today `lessonStatus` checks only the unit directly before.
- Test-out is offered on every unit not passed yet, the started one
  included, once a day. Today it needs a unit with no lesson introduced.
- A test is scored on the unit's own live items only: asked, almost and
  missed ids that are not live items of `data.unit` don't count.
- Progress's passed "Unit test" row says "Passed, {x} of 20", the score
  read from the unit's last passed test event.
- A unit test link opened when that test is not offered goes to home.
- The Progress "Needs practice" footnote reads "Reviews bring these back."

Not part of this plan: spreading test-out cards out (a later plan), any
other copy, content.

## Owns

- `src/domain/stats.ts` (`lessonStatus`, `testStatus` and what they need)
  and `src/domain/stats*.test.ts`.
- `src/domain/unit-test.ts` and its tests.
- `src/domain/reducer.ts` (`applyTest`) and `src/domain/reducer*.test.ts`.
- `src/app/session/session-end.tsx` (`TestEndScreen`'s score) and its tests.
- `src/app/session/session-entry.tsx` and its tests.
- `src/client/use-progress.ts` and its tests (expose what Progress needs
  for the score, no contract change).
- `src/app/progress/progress-entry.tsx`, `src/app/progress/progress-view.ts`
  and their tests.
- `src/components/progress/unit-row.tsx`, `src/components/progress/weak-skills.tsx`,
  `src/components/progress/progress-page.test.tsx` and the unit-row tests.
- `scripts/simulate-learner.ts` and `scripts/simulate-learner*.test.ts`,
  only if the gate change moves its numbers.

Off limits: `src/contracts/**`, `content/**`, everything else.

## Read first

- `docs/decisions.md` P4 and P19 (both amended 2026-10-04).
- `docs/plans/57-unit-tests.md`, `docs/plans/58-unit-test-screens.md`.
- `src/domain/stats.ts` (`isPassed`, `lessonStatus`, `testStatus`),
  `src/domain/unit-test.ts` (`isOffered`, `planTest`), `src/domain/reducer.ts`
  (`applyTest`), `src/app/session/session-entry.tsx` (`Ready`, `BackHome`).
- `.claude/rules/domain.md`, `.claude/rules/ui.md`, `.claude/rules/tests.md`.

## Steps

1. Every earlier unit. `lessonStatus` holds the next lesson behind the
   lowest earlier unit that is not passed (reason `test`, that unit).
   → verify: a test where unit 2 is tested out while unit 1 is half done:
   unit 3's first lesson is held with `unit: 1`; once unit 1 passes it
   opens; existing gate tests still pass; `pnpm test src/domain` passes.

2. Test-out on a started unit. `testStatus().outFor(unit)` is true for
   any unit not passed and not tried today, started or not. A passed
   test-out of a started unit marks its remaining lessons introduced and
   adds Easy cards only for live items without a card; existing cards are
   left as they are. Progress shows "Test out" on the active unit too.
   → verify: reducer test of a passed test-out on a half-done unit
   (existing cards unchanged, new cards Easy, missed ones due next day as
   in plan 57); stats test of `outFor` on a started unit; a unit-row test
   with "Test out" on the active unit; the Progress screenshot at 375.

3. Score on the unit's items. `applyTest` and `TestEndScreen` count only
   ids that are live items of `data.unit`. → verify: a reducer test with
   16 asked ids from another unit does not pass; the screen test shows
   the same score as the reducer for a mixed event.

4. Progress score. `useProgress` exposes the last passed test event per
   unit (or the events) without a contract change; `progress-entry.tsx`
   passes `scores` to `progressView`. → verify: a test of the hook or
   entry where a passed unit shows "Passed, 18 of 20"; the screenshot.

5. Stale link and footnote. In `session-entry.tsx`, a test kind whose
   test is not offered (`isOffered`) goes to home with `router.replace("/")`,
   as `BackHome` does. `weak-skills.tsx` footnote "Reviews bring these
   back." → verify: an entry test for a passed unit's test link lands on
   home; `progress-page.test.tsx` asserts the new footnote and its absence
   with no weak spots.

6. Simulation. `pnpm tsx scripts/simulate-learner.ts --summary` before and
   after in the PR body; any change explained. → verify: the output.

## Done when

Every verify above holds, the head commit carries `local-gate`, and the
PR body lists the screenshots (`.claude/review-assets/61-unit-test-follow-ups/`).

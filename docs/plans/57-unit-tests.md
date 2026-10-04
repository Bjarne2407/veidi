# 57 unit-tests

Wave 14 · depends on 51 (merged) and the contract PR below · lane `domain` · branch `pr/57-unit-tests` · coder `opus`

## Goal

Today the next unit opens when 70% of the previous unit's phrases have a
stability of 3 days. A new phrase leaves its first day at about 2.3 days
and same-day answers barely raise it, so every learner waits at least a
day per unit: 12 days for A1 at best, whatever they already know. The
2026-10-03 simulation (an advanced learner at 97% and 5 s per answer,
open sessions) finished on day 12 using 20 to 40 minutes a day, held by
nothing but the gate. Learners who already know some Estonian can't reach
their level, and slow learners wait without seeing why.

After this plan a unit ends with a unit test, passing it opens the next
unit, and a unit not started yet can be tested out of. This plan is the
domain and the session controller; plan 58 draws the screens.

Decided by Bjarne on 2026-10-03 (decision P19, P4 and P5 as amended that
day); nothing in this list is reopened:

- A test asks `UNIT_TEST_SIZE` = 20 live phrases of one unit, spread
  evenly over its lessons (a 4-lesson unit 5 each, a 3-lesson unit 7, 7
  and 6, earlier lessons first), typed: the whole phrase, the gap or
  dictation with P15's shares, never tiles. Grading and typo slack are
  `grade` as today.
- `UNIT_TEST_PASS` = 16: right answers count 1, typos (`almost`) half,
  wrong 0; 16 or more passes.
- Gate: the test of a unit is offered once all its lessons are
  introduced and it isn't passed, and can be taken right away. A unit's
  lessons start only once the previous unit's test is passed, from unit
  2 on. The 70% stability rule and the early-units exception (units 1 to
  3) go. The lesson floor still lets a lesson past the load check but
  never past a test that isn't passed.
- A test answer in a gate test is a normal `answer` event and moves the
  schedule, so a missed phrase comes back soon as any wrong answer does.
- Test-out: a unit with no lesson introduced and no test passed can be
  tested. Passed: the unit's lessons count as introduced and every live
  phrase of the unit gets a card as if typed and rated Easy the first
  time (FSRS gives about 8 days), except the phrases answered wrong,
  which get a typed learning card due at the start of the next day.
  Failed: no cards are saved, only the attempt; its practice time counts
  like any session (P19, 2026-10-04).
- One attempt per unit per day: a failed test (gate or test-out) is
  offered again from the next day (4 am rollover), with a fresh sample.
  A test left before its last answer is no attempt.

The contract PR, landed by the orchestrator before this plan starts
(README, "Contracts are frozen"), branch `pr/contracts-unit-test`:

- `src/contracts/events.ts`: a `test` event, `ref` the literal `"unit"`,
  `data` `{ unit: positive int, mode: "gate" | "out", asked: itemId[]
  (1 to 20), almost: itemId[], missed: itemId[] }`, both lists subsets
  of `asked`. The reducer works the score out from the lists, so a
  replay never re-grades.
- `src/contracts/progress.ts`: `UNIT_TEST_SIZE` = 20, `UNIT_TEST_PASS` =
  16, and `tests` on `progressStateSchema`: a record from the unit
  number (as a string) to `{ lastDay: dayKey, passed: boolean }`.
- `src/server/db/schema.ts`: `event_kind_check` allows `'test'`, with
  the migration from `pnpm db:generate --name event-kind-test`.
- The reducer's `emptyState` and the tests that build a whole
  `ProgressState` get `tests: {}`; a `test` event is ignored by the
  reducer until this plan (one `case` that returns the state).

Not part of this plan: any screen or copy (plan 58), the summary, the
admin, removing the stored `minutes` setting, A2 content.

## Owns

- New: `src/domain/unit-test.ts` and `src/domain/unit-test.test.ts`.
- `src/domain/stats.ts` (`lessonStatus`, `isLessonOverdue`, a new
  `testStatus`, and what they need), `src/domain/stats*.test.ts`.
- `src/domain/reducer.ts` (the `test` case and what it needs) and
  `src/domain/reducer*.test.ts`.
- `src/domain/planner.ts` (a `test` session kind) and
  `src/domain/planner*.test.ts`.
- `src/domain/__fixtures__/` (new fixtures only).
- `src/client/session-controller.ts` and its tests.
- `scripts/simulate-learner.ts` and `scripts/simulate-learner.test.ts`.
- `src/app/session/session-kind.ts` and its test, only to parse
  `kind=test&unit={n}&mode=gate|out` (plan 58 draws the screens).

Off limits: everything else. By name: `src/contracts/**` (the contract
PR above), `src/components/**`, `src/app/**` other than
`session-kind.ts`, `content/**`.

## Read first

- `docs/decisions.md` P4, P5, P15, P17 and P19.
- `docs/plans/51-lesson-or-review.md` (session kinds, `REVIEW_BATCH`).
- `src/domain/stats.ts` whole, `src/domain/planner.ts` (`newSession`,
  `planNext`, `modeFor`, `hashish`), `src/domain/reducer.ts`
  (`introducedCard`, `applyLesson`, `step`), `src/domain/srs.ts`
  (`newCard`, `review`), `src/domain/grading.ts`.
- `src/client/session-controller.ts`.
- `scripts/simulate-learner.ts`, `docs/audits/2026-10-01-learning-design.md`.
- `.claude/rules/domain.md`, `.claude/rules/tests.md`.

## Steps

1. The sample. `unitTest(content, progress, unit, nowMs, offsetMin)` in
   `unit-test.ts` returns the 20 questions `{ id, mode }`: per lesson
   its share (goal), the lesson's live items ordered by a hash of
   `test:{unit}:{dayKey}:{id}`, the first ones taken; the questions in
   lesson order. Mode per question as `modeFor` does for a review card
   (dictation, gap when the item has one, else the whole phrase), from
   the same hash, never `tiles` → verify: `unit-test.test.ts` on a
   3-lesson and a 4-lesson fixture unit: 20 questions, 7/7/6 and 5×4,
   no removed item, no `tiles`, `cloze` only on items with a gap, the
   same sample for the same day and a different one on the next day (at
   least 5 of 20 changed on a 52-item unit), and a unit with fewer than
   20 live items asks all of them.

2. Who may take which test. `testStatus(content, progress, nowMs,
   offsetMin)` gives `gate`: the lowest unit whose lessons are all
   introduced and whose test isn't passed, with `today: boolean` (tried
   today); and `outFor(unit)`: whether a test-out is open (no lesson of
   that unit introduced, not passed, not tried today). `lessonStatus`
   loses the stability gate and `EARLY_UNITS`: from unit 2 on, the next
   lesson needs the previous unit's test passed, else `{ ok: false,
   reason: "test", unit }`; the floor (`overdue`) still passes the load
   check but not a test. The load check's "new today" counts only cards
   introduced today that aren't in review (test-out cards start in
   review) → verify: stats tests for a unit fully introduced without a
   test (`reason: "test"`), the same after a passed test (`ok`), after
   a failed test today (`gate.today` true) and the next day (false), an
   overdue lesson behind a test that isn't passed (`reason: "test"`),
   unit 2's first lesson behind unit 1's test (no early-units
   exception), and a load check unaffected by 40 test-out cards
   introduced today. The tests that pinned the old gate and
   `EARLY_UNITS` (`stats-early-units`, `planner-early-units`, the gate
   cases of `stats.test.ts`) change to the new rule, each named in the
   PR body.

3. The reducer. A `test` event sets `tests[unit]` to `{ lastDay, passed
   }` (`passed` stays true once true). Test-out passed: each lesson of
   the unit not introduced gets the event's day in `lessons`; each live
   item of the unit without a card gets one: answered wrong, a typed
   learning card (`introducedCard` with `inputMode: "typing"`) due at
   the next day's 4 am in the event's offset; otherwise `review(newCard(),
   RATING.easy, at, offsetMin, seed)`, the seed being
   `{event id}:{item id}`, with
   `inputMode: "typing"`, `reps: 1`, `introducedAtMs: at`. Test-out
   cards don't count as the day's `fresh` (the runway reads it).
   Test-out failed and gate tests: only `tests` → verify: reducer tests:
   a passed test-out of a fixture unit gives every live item a card,
   the right ones in review with a due date 7 to 10 days out and
   typing, the missed ones learning and due at the next 4 am; its
   lessons are introduced; replaying the same events twice and in
   shuffled order (sorted by `(at, id)`) gives the same state; a failed
   test-out changes only `tests`; a later passed gate test keeps
   `passed` true after a failed one; an item that already has a card is
   left as it is.

4. The test session. `newSession` gains `{ kind: "test"; unit; mode }`;
   the session keeps the sample from `unitTest` taken at its start, and
   `planNext` returns its questions in order as card activities
   (`isExtra: false`), nothing else (no note drill, no learn-ahead, no
   extras), then no activity. A gate test is planned only when
   `testStatus` offers it, a test-out only when `outFor` does; else no
   activity at once. The controller grades each answer as today; in a
   gate test it records it as an `answer` event, in a test-out it
   records nothing per answer (the cards don't exist yet); after the
   last answer it records one `test` event with `asked`, `almost` and
   `missed`. Ending early records no `test` event. `session-kind.ts`
   parses `kind=test&unit={n}&mode=gate|out` (anything else falls back
   as plan 51 says) → verify: planner tests (20 activities then none,
   a test not offered gives none, an hour later still the same
   question, so no clock); controller tests: a gate test with 17 right
   records 20 `answer` events and a `test` event whose lists match, and
   `lessonStatus` then says `ok` for the next unit; a test-out with 15
   right records only the `test` event and nothing is saved; a test
   left after 5 answers records no `test` event; a test-out passed
   with 2 wrong leaves those 2 learning and due tomorrow; parser tests
   for the new kind and a bad unit.

5. The simulation. `scripts/simulate-learner.ts` takes the tests: a
   learner takes the gate test when it is offered and answers with the
   profile's accuracy. Profiles: `eager` (97%, 5 s: lesson sessions,
   the test and reviews back to back while home offers anything, up to
   2 hours a day), the existing daily ones (one lesson session and one
   review a day, the test when offered instead of the lesson), and
   `test-out` (97%, 5 s: tests out of every unit on day 1, then one
   review a day). The summary adds: the day all 43 lessons are
   introduced, first-attempt pass rate, longest wait on a test in days,
   the most reviews due on one day in the first 30 days → verify:
   `pnpm tsx scripts/simulate-learner.ts --summary` in the PR body;
   `eager` introduces all 43 lessons within 7 days; the 85% daily
   learners never fail one unit's test 3 times in a row. If either
   fails, or `test-out` has more than 150 reviews due on one day,
   `/escalate` with the table before step 6; don't tune the numbers
   (they are P19's).

## Finish (adds to implement-plan)

The PR body has the simulation summary before and after (step 5), and
lists every test whose expectation changed with the reason (step 2).
Review lenses: correctness, tests, security (the new event in the log).

## Done when

- A unit test of 20 typed questions is offered when a unit's lessons
  are all introduced, 16 passes, and passing opens the next unit (steps
  1, 2, 4).
- A passed test-out saves the unit as Easy cards with the missed ones
  due the next day; a failed one saves nothing (step 3).
- The simulation shows A1 within 7 days for the eager learner (step 5).
- `pnpm test:cov` keeps the domain floor.
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns".
- The local gate is green on the pushed head and the review has no
  blocking findings.

## Commits

1. `feat(domain): a unit test asks 20 phrases spread over the unit's lessons`
2. `feat(domain): the next unit opens after the unit test, not after three days`
3. `feat(domain): a passed test-out saves the unit as known`
4. `feat(client): the test session records its answers and the result`
5. `test(domain): the learner simulation takes unit tests`

PR title: `feat(domain): unit tests open the next unit, and a unit can be tested out of`.

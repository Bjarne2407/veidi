# 48 session-pacing

Wave 11 · depends on the contract PR below (main at 9fb5dea or later) · lane `domain` · branch `pr/48-session-pacing` · coder `opus`

## Goal

Bjarne's first day on production (2026-10-02, his own event log, read in
the session that wrote this plan): 37 phrases introduced, 79 phrase
answers, all of them word tiles, 69 sound picks, no typed answer. What
the log shows and where it comes from:

- Every phrase was shown exactly twice. The second showing was the whole
  lesson again 10 minutes later, in the same order and as the same tile
  exercise (25 cards in a row at 17:01, 14 at 18:44). The learning steps
  are 1 and 10 minutes and `learningDueBy` sorts by due time, so cards
  introduced together come back together.
- Typing can't happen on the day a phrase is introduced: a card needs 2
  correct tile answers (P6) and gets exactly 2 showings before it
  graduates for about two days.
- With no card left, `planExtra` returns a sound drill every round, and
  "drilled this session" starts again with each "keep going". After the
  unit's dialogue the log has 45 sound picks in a row.
- All of unit 1 was introduced on day one. Unit 2 then waits for the unit
  gate (70% of unit 1 in review with 3 days of stability), so the next
  days have no new lesson.
- One card came twice in a row (`u01-2-05`, 4 seconds apart): learn-ahead
  picked the card that had just been answered.

Decided by Bjarne on 2026-10-02 (P4 and P6 as amended that day):

- One correct tile answer moves a card to typing. The second showing of
  a new phrase is then typed: the gap fill when the item has one, else
  the whole phrase (`modeFor`, unchanged).
- A second showing never replays the lesson in its order.
- The same card never comes twice in a row through learn-ahead.
- At most one sound drill per session, and never as a filler. With
  nothing left the session ends and the summary shows.
- In units 1 to 3 the first new lesson of a day starts whatever the unit
  gate and the load check say. A further lesson on the same day follows
  them as before.

The contract PR, landed by the orchestrator before this plan starts
(README, "Contracts are frozen"): `TILE_CORRECT_TO_TYPING` in
`src/contracts/progress.ts` goes from 2 to 1, with the reducer tests
that count tile answers. Nothing else is in it.
`TILE_CORRECT_TO_TYPING_AFTER_FALLBACK` and `TYPED_WRONG_TO_TILES` stay.
Replay stays deterministic: an old tile answer to a card that is already
on typing leaves the input mode as it is (`nextInput`).

Not part of this plan: the learning steps, FSRS, the rating rule, the
session controller (plan 49 owns it next), the lesson intro (plans 44
and 50), the home screen, any copy.

## Owns

- `src/domain/planner.ts` and `src/domain/planner*.test.ts`.
- `src/domain/stats.ts` (only `lessonStatus` and what it needs),
  `src/domain/stats*.test.ts`.
- `src/domain/__fixtures__/` (new fixtures only).
- `scripts/simulate-learner.ts` and `scripts/simulate-learner.test.ts`.
- `src/app/progress/progress-view.ts` and
  `src/app/progress/progress-view.test.ts` (step 5).
- `docs/standards.md` (the "Tiles ↔ typing" bullet and nothing else).

## Read first

- `docs/decisions.md` P4, P6, P15; `docs/standards.md` "Product rules".
- `src/domain/planner.ts` whole, `src/domain/stats.ts` (`lessonStatus`,
  `unitStatus`, `isLessonOverdue`), `src/domain/reducer.ts`
  (`nextInput`), `src/domain/srs.ts` (the learning steps).
- `scripts/simulate-learner.ts` and
  `docs/audits/2026-10-01-learning-design.md`.
- `.claude/rules/domain.md`.

## Steps

1. The first-day fixture. Domain code may import only `domain` and
   `contracts` (`eslint.config.mjs`), so neither the controller nor the
   real content: a new fixture in `src/domain/__fixtures__/` builds
   content shaped like unit 1 in the style of `planner-content.ts`
   (three lessons of 11 to 13 items, sound notes with pairs on the first
   two) and a loop that does what `SessionController` does on each move:
   `planNext`, then `apply` of the answer, sound, lesson and time events
   it would record, with an injected clock. The day the goal describes:
   a 10-minute session takes the first lesson, every card is answered
   right in 3 to 5 seconds, then "keep going" twice (a fresh
   `newSession` from the state reached). No planner change yet → verify: a
   new `planner-first-day.test.ts` pins today's behaviour as the
   baseline (the second showing of lesson 1 is its 11 cards in lesson
   order; with the contract PR on main its first showing is `tiles` and
   its second is `cloze` or `produce`; a session has more than one sound
   drill) and the test's name says it is the baseline that steps 2 to 4
   change.

2. The second showing is mixed. On the fixture the second showing does
   not come through "due now": the cards are 10 minutes out, and the
   learn-ahead pick (`soon`, due within `LEARN_AHEAD_MS`) takes them in
   due order, which is the lesson's order. So the rule covers both picks.
   Among learning and relearning cards that are due now, and again among
   those due within `LEARN_AHEAD_MS`: a card never answered (`reps` 0)
   keeps the lesson's order; cards answered before come in an order
   hashed from the card id and its `reps` (`hashish`, no clock, no
   randomness), and one whose topic differs from `session.lastTopic`
   goes first when there is one. Within one pick, never-answered cards
   come first, then the answered ones (plan 50's groups rely on that). A
   card due now still always comes before one that is only due soon →
   verify: on the fixture the second
   showing of the first lesson goes through the learn-ahead pick (the
   test asserts that no card of it was due yet), is not the lesson's
   order, holds the same 11 ids, and is the same order on every run; a
   test with several cards answered before and due now, also mixed, and
   one of them with a topic other than `lastTopic` comes first; a
   test that first showings stay in lesson order; a pick holding both
   kinds returns the never-answered cards first.

3. Never twice in a row through learn-ahead. "Just shown" comes from the
   progress, not from the session, so it holds across "keep going" (each
   round starts a fresh `Session`): it is the card with the latest
   `lastReviewAtMs` in `progress.cards`. The learn-ahead pick (`soon`)
   skips that card; a card that is due now may still follow itself,
   because its step has really passed → verify: a test with one
   relearning card due in 10 minutes and nothing else: after its answer
   the planner goes to the extras, not to the same card; with a second
   card due soon, that one comes first; the same two cases on a fresh
   `newSession` from that progress (a "keep going"); a card just
   answered that is due now is returned again.

4. One sound drill per session, no filler. A session that has drilled
   one tag (`soundDone.size >= 1`) gets no further drill, from the note
   rule or from the extras. `planExtra` no longer falls back to a drill
   when there is no weak-spot card: it returns no activity and the
   session ends (P4: none as a filler). The drill on every sixth extra
   round stays, while none was drilled; it only comes between weak-spot
   cards, never in place of a missing one → verify: on the fixture no
   session has more than one drill; a session with nothing due, no
   lesson and no weak-spot card gets `activity: null` at once and no
   drill; a session that drilled one tag and then starts a lesson with
   a sound note goes on to a card, not a drill; the step 1 baseline test
   is rewritten to the final behaviour and renamed after it; `planner-extra.test.ts` and `planner-sound-note.test.ts`
   updated, and the diff of the inline snapshot in
   `planner-golden.test.ts`, each changed expectation named and
   explained in the PR body (no `-u` refresh without that).

5. A lesson a day in units 1 to 3. In `lessonStatus`, when the next
   lesson's unit is 3 or lower (`EARLY_UNITS`) and no lesson was started
   today (`progress.lessons` holds the day), the answer is `ok` before
   the unit gate and the load check are asked. The overdue rule stays
   first. `progress-view.ts`: a unit with a started lesson is `active`
   even when the unit before it is not solid, so units 2 and 3 don't
   show a lock while their lessons run; a locked unit in the early
   range reads "Opens after unit N" (the copy that exists) → verify:
   stats tests for the first lesson of a day in unit 2 and in unit 3
   with the unit before not solid (`ok`), a second one the same day
   (`gate`), the gate passing but `projected > cap` in unit 2 (first of
   the day `ok`, a second `load`), unit 4 (`gate` as before), and an
   overdue lesson in unit 2
   that answers `overdue` (the overdue rule still first); `progress-view.test.ts`: unit 2 with a started lesson
   and unit 1 not solid is `active`, a locked unit 3 reads "Opens after
   unit 2", unit 4 is locked with the 70% hint as before; `pnpm tsx scripts/simulate-learner.ts --summary` before
   and after, both in the PR body: every profile that practises daily
   starts a lesson on each practised day until unit 3 is introduced, and
   the largest due backlog per profile is printed. If the 70% accuracy,
   typical speed profile ends a day in the first three weeks with more
   due than two sessions clear, `/escalate` with the numbers rather
   than tune a constant.

6. `docs/standards.md`: the "Tiles ↔ typing" bullet says 1 correct tile
   answer → verify: `grep -n "correct tile" docs/standards.md`.

## Done when

- On the first-day fixture: the second showing of a new phrase is typed
  and not in lesson order, no card follows itself through learn-ahead,
  no session has more than one sound drill, and a session with nothing
  left ends (steps 1 to 4).
- In units 1 to 3 a learner who practises gets a new lesson each day
  (step 5), and the simulation's before and after are in the PR body.
- `pnpm test:cov` keeps the domain floor.
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns".
- The local gate is green on the pushed head (`bash
  scripts/local-gate.sh`) and the review has no blocking findings.

## Commits

1. `test(domain): the first day as a planner fixture`
2. `feat(domain): a second showing comes in a mixed order`
3. `fix(domain): learn-ahead never repeats the card just shown`
4. `feat(domain): one sound drill per session and none as a filler`
5. `feat(domain): a new lesson each day in units 1 to 3`
6. `docs(harness): one correct tile answer moves a card to typing`

PR title: `feat(domain): new phrases are typed on day one and drills stop filling sessions`.

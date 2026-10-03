# 51 lesson-or-review

Wave 13 · depends on 50 and on its mockup (see "Not ready yet") · lane `domain + ui` · branch `pr/51-lesson-or-review` · coder `opus`

## Not ready yet

This plan changes home and the progress page, which have round 5
mockups (UX5), and adds a lesson page that has none. It must not start
before `docs/plans/51-lesson-or-review-mockup.html` exists, drawn in a
session with Bjarne, and the rules marked "to confirm" below are
confirmed there. That session also rewrites the steps with the
mockup's sizes and copy, as plan 44's did. Until then the orchestrator
skips this plan.

## Goal

From Bjarne's first day (2026-10-02): "It's not clear in which session
you are." Home has one Start button, and the session mixes a new lesson,
reviews and leftovers as the planner sees fit. Nothing says whether this
is something new or a repetition, and there is no way back to a lesson
that was introduced earlier.

Decided by Bjarne on 2026-10-02 (decision P17):

- Home offers the new lesson and the review as two separate starts. The
  session says which one it is.
- A lesson that was introduced can be opened again from Progress: its
  notes and phrases to read and hear, and "Practice these" to answer its
  phrases again.
- Answers given in such a practice count like any other answer: they are
  stored and move the schedule.
- Going back is by lesson, not by past session. The event log has no
  sessions, and a session id would be a contract change nobody needs
  for this.

To confirm in the mockup session:

- A lesson session is the lesson and its own phrases, both showings,
  and ends there, whatever the minutes picker says. The picker sets the
  length of a review.
- A review session never starts a lesson. With nothing due it is the
  leftovers (plan 48: weak-spot cards, with at most one sound drill
  between them) and then ends; with no leftovers either it has nothing
  to show, so home must not offer it.
- With no lesson available (the unit gate, the load check) home shows
  only the review, and the other way round.
- What home says when neither is there.
- Where the lessons sit on the progress page (under their unit's row),
  and what a lesson that is not introduced yet looks like.
- The words on the two buttons and in the session's top bar.

Not part of this plan: replaying a past session, a session id on
events, free practice that leaves the schedule alone, the unit gate.

## Owns

Final list after the mockup session. Expected:

- `src/domain/planner.ts` and its tests (a session kind).
- `src/client/session-controller.ts` and its tests (the kind, and a
  practice run over one lesson's cards).
- `src/components/home/home.tsx`, `home-copy.ts`,
  `src/app/_learner/home-screen.tsx` and their tests.
- `src/app/session/session-entry.tsx`, `session-loop.tsx`,
  `src/components/exercise/exercise-top-bar.tsx` and their tests.
- `src/app/progress/progress-view.ts`,
  `src/components/progress/progress-page.tsx`, `unit-row.tsx`,
  `progress-types.ts` and their tests; a new route for the lesson page.
- `e2e/session.ts` and a new e2e test.

## Read first

- `docs/decisions.md` P4, P5, P17, UX5, UX8.
- `docs/plans/48-session-pacing.md`, `49-petal-and-time.md`,
  `50-first-lesson.md`.
- `src/domain/planner.ts` (`planNext`, `hadItsLesson`, `newSession`).
- `src/components/home/home.tsx`, `src/app/_learner/home-screen.tsx`,
  `src/app/session/session-loop.tsx`.
- `src/app/progress/progress-view.ts`, `src/components/progress/*.tsx`.
- `src/components/exercise/lesson-intro.tsx` (plans 44 and 50).

## Steps

A sketch, replaced after the mockup session:

1. The planner takes a session kind. `lesson`: the note drill, the
   lesson, then only learning and relearning cards, due or due soon.
   `review`: everything but a lesson → verify: planner tests for both
   kinds on plan 48's first-day fixture.
2. Home shows the starts that exist and passes the kind to the session
   route; the top bar names it → verify: component tests for the four
   combinations of "lesson available" and "reviews due".
3. Progress lists each unit's lessons; an introduced lesson links to
   its page → verify: view-model and component tests.
4. The lesson page shows the lesson with plan 44's screens (notes,
   then every group of phrases); "Practice these" runs its introduced
   cards once each in a mixed order, in the mode `modeFor` gives, and
   records the answers; then the summary → verify: a controller test
   that the run holds exactly the lesson's cards once, that each answer
   is a normal `answer` event, and that the time counts for the day.
5. E2E: start a lesson from home, finish it, see only the review on
   home; open the lesson from Progress and practise it → verify: `bash
   scripts/e2e.sh` on the new test, both projects.

## Done when

- Written after the mockup session.

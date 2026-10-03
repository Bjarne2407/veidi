# 51 lesson-or-review

Wave 13 · depends on 50 (merged) · lane `domain + ui` · branch `pr/51-lesson-or-review` · coder `opus`

## Goal

From Bjarne's first day (2026-10-02): "It's not clear in which session
you are." Home has one Start button, and the session mixes a new lesson,
reviews and leftovers as the planner sees fit. Nothing says whether this
is something new or a repetition, and there is no way back to a lesson
that was introduced earlier.

After this plan home offers the new lesson and the review as two
starts, the session says which one it is, and Progress opens each
unit's lessons so a learned lesson can be read and practised again.

Decided by Bjarne on 2026-10-02 and 2026-10-03 (decision P17); nothing
in this list is reopened:

- The reference is `docs/plans/51-lesson-or-review-mockup.html` (round
  8). It replaces round 5's screen 2 (home) and the unit list of screen
  11 (an exception to UX5); everything it doesn't draw stays as it is.
  Its minutes picker is gone (P5 as amended on 2026-10-03): wherever the
  mockup draws "How long today?" and the picker, the build has nothing.
- Session kinds. `lesson`: the next lesson, the one `lessonStatus`
  names (plan 44's cards, plan 50's groups); then only that lesson's cards until each had its second
  showing, then the summary. A card answered wrong comes back within
  the session as it does today, so the session runs until every card of
  the lesson has left learning or is due later than `LEARN_AHEAD_MS`.
  In this kind only, the card just shown may come back through
  learn-ahead when no other card of the lesson is left (an exception to
  plan 48's rule, so the last card of a lesson is never stranded). A
  lesson session left early is not resumed: the lesson counts as
  introduced, and its learning cards come back in the next review like
  any learning card due.
  `review`:
  never a lesson; learning cards due, reviews due, then a waiting
  dialogue of a finished unit, then the summary. It ends after
  `REVIEW_BATCH` = 30 card answers even when more are due ("Keep going"
  starts the next 30). With nothing due at its start ("Practice
  anyway"), it runs the leftovers (plan 48: weak-spot cards, at most one
  sound drill between them) up to the same 30 answers. `practice`: one learned lesson's cards, each once,
  in an order hashed from `order:{id}:{reps}` (not the input `modeFor`
  hashes, so the order is not grouped by mode), ties broken by id, in
  the mode `modeFor` gives, then the summary; no budget. The order is
  the same for the same progress (planning twice from one state).
- No minutes anywhere (P5 as amended on 2026-10-03). `newSession` takes
  no minutes and no kind has a time budget, so the timed-session rules
  (`hadItsLesson`, `REVIEW_SHARE_WITH_LESSON`, `FIRST_LESSON_FIT` and the
  time check in `lessonThatFits`) go. The picker leaves home and the
  session, Settings loses its "Usual length" row, and
  `src/components/home/minutes-picker.tsx` and
  `src/app/_learner/use-minutes.ts` are deleted. The stored `minutes`
  setting stays in `src/contracts/api.ts`, the database and the export,
  unread (contracts are frozen; removing it is a later contract PR).
- Answers in every kind are stored as normal `answer` events and move
  the schedule; time counts for the day and the petal (plan 49).
- Home, four states (mockup row 1):
  - lesson and reviews: "New lesson: {title}" as the accent, "or",
    "Review {n} phrases" in primary ink;
  - only reviews: "Review {n} phrases" as the accent;
  - only a lesson: "New lesson: {title}" as the accent;
  - neither: the sub line "All done for today." and a quiet "Practice
    anyway", which starts a `review`; it is hidden when a fresh review
    session would have no activity at all.
  "Review {n} phrases" counts what a review would show soon: reviews due
  today and learning cards due within `LEARN_AHEAD_MS` (`dueCount`
  changes to match, so a lesson left minutes ago shows as a review, not
  "All done for today."); "Review 1 phrase"
  for one. The footer stays as today, with the credit and the
  disclaimer (P16). When no lesson is available, reviews are not due and leftovers
  exist, home is in the "neither" state with "Practice anyway".
- The first visit's "Start" (`start-screen.tsx`) starts a `lesson`.
- "Keep going" on the summary starts what home would offer first: a
  `lesson` if one is available, else a `review`; with neither and no
  leftovers the button is hidden.
- The session's top bar names the kind left of the meter: "New lesson"
  or "Review" (`practice` says "Review"). The meter of a `lesson`
  fills by the lesson's cards that are done (left learning, or due
  later than `LEARN_AHEAD_MS`) over its live items, of a `practice` by
  answers over its cards, of a `review` by answers over the cards due
  at its start, at most 30 (over 30 for "Practice anyway").
- Progress: each unit row opens and closes (a button with
  `aria-expanded` and a chevron); the active unit is open at first.
  Under it its lessons: a learned lesson (introduced) has a filled
  check and links to its page; the others are greyed with an empty
  circle and no link: `<span role="link" aria-disabled="true">`, which a
  screen reader announces as a dimmed link (no new copy, no tab stop). The unit's button has
  `aria-controls` on its list. Locked units open too, all lessons
  greyed.
- The lesson page `/lesson/{id}` shows plan 44's cards for a learned
  lesson under a back bar with "Unit {n}" (its icon's accessible name
  is "Progress", where it goes, so it differs from the footer's "Back");
  the first screen's kicker is
  "Lesson" where a new lesson says "New lesson", and so is the
  screen region's name; the last screen lists
  all phrases in one list (no groups); "Practice these" starts a
  `practice` of that lesson. A lesson that is not introduced, or an
  unknown id, shows the not-found page.
- Copy, all of it new: "New lesson: {title}", "Review {n} phrases",
  "Review 1 phrase", "or", "All done for today.", "Practice anyway",
  "New lesson" and "Review" in the top bar, "Lesson", "Unit {n}" on the
  lesson page's bar. Kept: "Tere tagasi!", `home-copy.ts`'s sub lines,
  "Start" on the first visit, "Practice these", "Continue", "Back".
  Removed: "How long today?", the picker's labels and Settings' "Usual
  length". Anything else is missing copy:
  `/escalate`.

Not part of this plan: replaying a past session, a session id on
events, free practice that leaves the schedule alone, the unit gate, the
summary's look, the admin.

## Owns

- `src/domain/planner.ts` and `src/domain/planner*.test.ts`,
  `src/domain/__fixtures__/` (new fixtures only).
- `src/client/session-controller.ts` and its tests.
- `src/app/session/page.tsx`, `src/app/session/session-entry.tsx`,
  `src/app/session/session-loop.tsx`,
  `src/app/session/session-progress.ts`,
  `src/app/session/session-step.tsx` and their tests; a new
  `src/app/session/session-kind.ts` with its test.
- `src/components/exercise/exercise-top-bar.tsx`,
  `src/components/exercise/exercise-screen.tsx`,
  `src/components/exercise/lesson-intro.tsx`,
  `src/components/exercise/lesson-progress.tsx` and their tests.
- `src/components/home/home.tsx`, `src/components/home/home-copy.ts`,
  `src/app/_learner/home-screen.tsx`,
  `src/app/_learner/home-stats.ts` and their tests.
- `src/app/progress/progress-view.ts`,
  `src/components/progress/progress-page.tsx`,
  `src/components/progress/unit-row.tsx`,
  `src/components/progress/progress-types.ts`,
  `src/components/progress/progress-copy.ts`,
  `src/components/progress/__fixtures__/progress-fixtures.ts` and their
  tests; a new `src/components/progress/lesson-list.tsx` with its test.
- New: `src/app/lesson/` (the route, its entry and tests).
- The tests that call `newSession` today, only to pass a kind:
  `src/domain/reducer.content-change.test.ts`,
  `src/app/session/session-summary-flow.test.tsx`,
  `src/app/session/session-flight.test.tsx`,
  `src/app/session/session-summary-screen.test.tsx`,
  `src/app/session/shadow-lines.test.ts`,
  `src/app/session/session-steps.test.tsx`, and any other caller
  `grep -rn "newSession(" src scripts` lists.
- `src/app/session/session-end.tsx`,
  `src/app/session/session-summary-screen.tsx` and
  `src/components/summary/session-summary.tsx` with their tests, only
  for an optional `onKeepGoing` that hides "Keep going" when absent.
- Deleted: `src/components/home/minutes-picker.tsx`,
  `src/app/_learner/use-minutes.ts` and their tests.
- `src/components/settings/sessions-group.tsx`,
  `src/components/settings/settings-page.tsx`,
  `src/app/settings/settings-entry.tsx`,
  `src/app/settings/settings-entry.fixtures.tsx` and their tests, only to
  drop the "Usual length" row.
- `src/app/_learner/start-screen.tsx` (its comment about the 10-minute
  default) and `scripts/simulate-learner.ts` with its test (sessions by
  kind instead of 10 minutes).
- `src/app/dev/screens/page.tsx`, `src/app/dev/screens/home.tsx`,
  `src/app/dev/screens/page.test.tsx` (new states).
- `e2e/session.ts`, a new `e2e/lesson-or-review.test.ts`, and other
  files in `e2e/` only on the lines that press home's start button.

Off limits: everything else. By name: `src/contracts/**`,
`content/**`, `src/app/globals.css` (no new token), the summary's
look, `src/components/home/first-visit.tsx` (its Start stays).
The app keeps its self-hosted font; nothing from the mockup's `<head>`
is ported (L6).

## Read first

- `docs/plans/51-lesson-or-review-mockup.html` in a browser and as
  source; round 5's screens 2 and 11 for what stays.
- `docs/decisions.md` P4, P5 (as amended 2026-10-03), P17, UX5, UX8.
- `docs/plans/48-session-pacing.md`, `49-petal-and-time.md`,
  `50-first-lesson.md` (what they changed in the planner, controller and
  lesson intro).
- `src/domain/planner.ts` (`newSession`, `planNext`, `hadItsLesson`,
  `planExtra`, `modeFor`); `src/client/session-controller.ts`.
- `src/app/session/session-loop.tsx`, `session-entry.tsx`,
  `session-progress.ts`; `src/app/_learner/home-screen.tsx`,
  `start-screen.tsx`; `src/components/home/home.tsx`, `home-copy.ts`.
- `src/app/progress/progress-view.ts`, `src/components/progress/*.tsx`.
- `src/components/exercise/lesson-intro.tsx`, `lesson-cards.ts`,
  `phrase-groups.ts` (plans 44 and 50).
- `node_modules/next/dist/docs/` on dynamic routes (`params` is a
  Promise) and on `useSearchParams` with Suspense, before steps 2 and 5.
- `.claude/rules/domain.md`, `.claude/rules/ui.md`,
  `.claude/rules/tests.md`.

## Steps

1. Session kinds in the planner. `newSession(startMs, kind)`
   with `kind` `{ kind: "lesson" } | { kind: "review" } | { kind:
   "practice"; lessonId }`; `Session` keeps it, and `planNext` branches
   on it. `lesson`: no budget; the note drill and the next lesson when
   `lessonStatus` is `ok` (else no activity); then
   learning and relearning cards of that lesson due now or within
   `LEARN_AHEAD_MS`, the card just shown included when it is the only
   one left, then no activity. `review`: today's planner without any lesson and
   without a budget: it never calls `lessonThatFits`, not for an overdue
   lesson and not in `planLast`; learning cards due, reviews due, a
   waiting dialogue, then no activity, ending after `REVIEW_BATCH` card
   answers; with nothing due at its start, leftovers up to the same
   batch. `practice`: the lesson's live, introduced cards not yet seen in this
   session,
   in the order above, then no activity → verify: planner tests on plan
   48's first-day fixture: a `lesson` session introduces the lesson,
   shows each card twice and ends, with no review and no other lesson's
   card; the same with one answer Again, also on the last card left
   (that card comes back, the session ends after it with the meter
   full); no kind ends by the clock (a card is still returned an hour
   after the start); a `review` never returns a lesson with one
   available, also with its leftovers run out; a `review` with 45 cards
   due ends after 30 answers and a fresh `review` then returns the
   remaining due cards; a `review` with due cards returns no weak-spot
   card after the last due one;
   a fresh `review` with only leftovers returns a weak-spot card and
   with neither returns no activity at once; a `review` with an overdue
   lesson (P4's floor) still returns no lesson, while `lessonStatus`
   says `overdue` so home offers it; a `lesson` session left after
   three answers, then a fresh `review` with the clock past
   `LEARN_AHEAD_MS`, returns that lesson's learning cards, and
   `lessonStatus` names the next lesson, not that one; a `practice` returns
   exactly the lesson's live, introduced cards once each (a removed
   item with a card is left out), each in the mode `modeFor` gives, the
   same order when planned twice from one state, and none of another
   lesson; a `practice` of an unknown or not introduced lesson returns
   no activity at once; a `lesson` with no lesson available returns no
   activity at once. `kind` is required. `reducer.content-change.test.ts` runs as `{ kind:
   "lesson" }`, so its "never lesson A again" guard is still exercised.
   The golden session in `planner-golden.test.ts`
   runs as `{ kind: "review" }`; its inline snapshot changes as
   expected: the u02 lesson line and its cards drop out, the later lines
   move earlier (the dialogue to about +0:40), and the session ends after
   the dialogue instead of filling the time to +10:00 with weak-spot
   extras; every other line keeps its kind and order. The PR
   body shows that diff and explains each new line (no blind
   `-u`). The lesson flow is covered by the explicit assertions above, no
   second snapshot (`.claude/rules/tests.md` allows only the golden).

2. The session knows its kind. `session-kind.ts` parses `kind` and
   `lesson` from the URL (`/session?kind=lesson|review|practice`,
   `&lesson={id}` for practice; no `kind` means `lesson` when one is
   available, else `review`) and decides "keep going" as the goal says.
   The controller takes the kind and passes it to `newSession`.
   `ExerciseTopBar` takes `label` and shows it left of the meter as in
   the mockup; `sessionProgress` fills by kind → verify: tests for the
   parser (each kind, no `kind` with a lesson available (`lesson`) and
   without (`review`), an unknown kind, practice without a lesson or
   with one that is not introduced: `review`); controller tests that in
   a `lesson` and a `practice` each answer is a normal `answer` event
   that moves the card's schedule, that their time slices count for the
   day's `practiceMs` (which the petal reads, plan 49), and that a
   `practice` run holds exactly the lesson's cards once each and is not
   sorted by mode; for "keep going" in the three cases, the third with
   no `onKeepGoing` passed and no "Keep going" button on the summary; for the meter of each kind, and that the top bar shows "New
   lesson" and "Review"; `session-loop.test.tsx`: a `lesson` round ends
   with the summary after the lesson's cards.

3. Home. `Home` takes the next lesson's title (or none), the due count
   and whether leftovers exist, and renders the four states of the
   mockup without the picker; the buttons go to `/session?kind=lesson` and
   `/session?kind=review`. `home-screen.tsx` works them out with
   `lessonStatus`, `dueCount` and `planNext` on a fresh `review`
   session. On `lg` the starts sit in the right panel where the picker
   was → verify: component tests for the four states (which buttons,
   which is accent, no picker in any state, "Review 1 phrase", and where
   each goes: `/session?kind=lesson` for the new lesson,
   `/session?kind=review` for the review and "Practice anyway"), and
   that
   "Practice anyway" is hidden when there are no leftovers; a
   `home-stats` test that maps progress fixtures to each of the four
   states, including "no lesson, nothing due, but leftovers" (neither, with
   "Practice anyway"), "lesson available, nothing due, leftovers" (only
   a lesson, no "Practice anyway") and "nothing at all" (neither, without it), and
   one with a known number of due cards whose review count equals
   `dueCount`, and one after a lesson left early, with the clock one minute after
   leaving (home shows "Review {n} phrases" counting those learning
   cards, and does not offer that lesson again); the e2e
   lines that press home's start button use the new names.

4. Progress. `progressView` gives each unit its lessons with `learned`
   and the lesson id; `UnitRow` becomes a button that opens and closes,
   with `lesson-list.tsx` under it as in the mockup; the active unit is
   open at first → verify: view-model tests (learned and not learned,
   a locked unit's lessons all not learned); component tests for the
   open and closed row, `aria-expanded`, the active unit open at first
   and the others closed, `aria-controls` naming the list, a locked
   unit that opens and lists its lessons greyed, each checked with
   `expect(getByRole("link", { name })).toHaveAttribute("aria-disabled",
   "true")` and `not.toHaveAttribute("href")`,
   links only on learned lessons (`/lesson/{id}`), the chevron's
   turn.

5. The lesson page. A `/lesson/[id]` route under the learner gate (as
   `/progress`), rendering `LessonIntro` in a `revise` mode: the back
   bar with "Unit {n}", "Lesson" as the first screen's kicker and as
   the region's name (the component names it "New lesson" today), all
   phrases on the last screen, "Practice these" going to
   `/session?kind=practice&lesson={id}`. Not introduced or unknown:
   `notFound()`. Nothing under `docs/design/` changes (ui rules); the
   mockup is the reference through P17 and `.claude/rules/ui.md`. The
   app bar stays as `home-app-bar.tsx` draws it at every width →
   verify: tests for the revise mode (`getByRole("region", { name:
   "Lesson" })` present and no "New lesson" region, the bar's "Unit {n}" for the
   lesson's unit and its "Progress" name, kicker, one list of all live
   phrases, no groups, the link), for a not introduced and an
   unknown id; `/dev/screens` has `home-both`, `home-review`,
   `home-lesson`, `home-done`, `progress-lessons`, `lesson-page`.

6. E2E. New `e2e/lesson-or-review.test.ts`, a fresh guest at 375 × 812:
   the first visit's "Start" runs a `lesson` (top bar "New lesson") to
   the summary, every card answered right through `e2e/session.ts`;
   home then shows "Tere tagasi!" and either "New lesson: …" or "All
   done for today.", and no "Review" start (the lesson's cards graduated and
   are not due). Whether it offers lesson 2 depends on the load check
   and is covered by step 3's `home-stats` test, not here;
   Progress shows unit 1 open with lesson 1 linked; its page shows 4
   screens and "Practice these" runs a session labelled "Review" with
   lesson 1's phrases only; axe has nothing serious on home, Progress and
   the lesson page → verify: `bash scripts/e2e.sh
   e2e/lesson-or-review.test.ts` green in both projects; the full suite
   in the local gate.

## Finish (adds to implement-plan)

Screenshots from `pnpm build && pnpm start` into `<main
checkout>/.claude/review-assets/51-lesson-or-review/`: at 375 × 812,
light and dark, `home-both`, `home-review`, `home-lesson`,
`home-done`, `session-label`, `progress-lessons`, `lesson-page-first`,
`lesson-page-phrases`; at 1280 ×
800, light, `desktop-home`. The review runs four lenses, the design
lens against the mockup.

## Done when

- Home shows the four states of the mockup and starts the right kind
  (step 3).
- A `lesson` session holds only its lesson and ends after the second
  showings; a `review` never starts a lesson; a `practice` holds one
  lesson's cards once each (steps 1, 2).
- The top bar says "New lesson" or "Review" (step 2).
- Progress opens a unit to its lessons and a learned lesson's page can
  be read and practised (steps 4, 5, 6).
- `pnpm test:cov` keeps the domain floor.
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns".
- The local gate is green on the pushed head and the four-lens review
  has no blocking findings.

## Commits

1. `feat(domain): a session is a new lesson, a review or a lesson's practice`
2. `feat(app): the session knows its kind and says it in the top bar`
3. `feat(ui): home offers the new lesson and the review as two starts` (with the picker and Settings' "Usual length" removed)
4. `feat(ui): progress opens each unit to its lessons`
5. `feat(app): a learned lesson has its own page to read and practise`
6. `test(test): e2e for a new lesson, a review and a lesson's practice`

PR title: `feat(app): new lesson or review, and a way back to every lesson`.

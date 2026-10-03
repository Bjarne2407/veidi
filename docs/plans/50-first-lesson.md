# 50 first-lesson

Wave 12 · depends on 44 and 49 (both merged) · lane `content + ui` · branch `pr/50-first-lesson` · coder `sonnet`

## Goal

The first lesson is the first contact with Veidi. With plan 44 it is 9
screens: 6 grammar cards and 2 sound cards about letters, stress and
vowels (about 1,900 characters), then one list of all 11 phrases, then
the practice. A new learner reads 8 screens before the first phrase and
meets all 11 at once. Bjarne wants the opposite: after a few minutes
the feeling "I can say hello now".

Plan 44 stays as it is. This plan builds on it.

Decided by Bjarne on 2026-10-02 (UX8 as amended that day); nothing in
this list is reopened:

- Lesson 1 keeps its 11 phrases. It is not split and not shortened.
- Lesson 1's note is three cards: the paragraphs that start "Good news
  first", "Stress is always on the first syllable" and "The greetings
  for the time of day". Its other blocks move, whole and unchanged:
  "Most letters are the Latin ones you know" with its table, "A few
  consonants to watch" and "Two vowels side by side" go to the front of
  lesson 2's grammar note, in that order. Lesson 1's sound note and its
  five word pairs go to the end of lesson 3's sound note and become
  lesson 3's pairs. Lesson 1 has no `sound` afterwards, so its session
  has no sound card and no sound drill.
- No sentence is rewritten. A sentence that reads wrong where it lands
  is not fixed here: list it in the PR body.
- In every lesson the phrases come in groups of at most 4, as even as
  they can be and in the lesson's order (11 → 4, 4, 3; 13 → 4, 3, 3, 3;
  8 → 4, 4). The intro's last screen shows the first group. "Practice
  these" starts the lesson as before. Each further group shows on a
  screen of its own right before its first card, with "Practice these"
  again.
- A group's screen also shows when a later session reaches a phrase of
  that group that was never answered: the learner has not met it yet.
- After the shadowing lines of a session that introduced a lesson, and
  before the summary, one screen per introduced lesson lists what the
  learner can now say: the lesson's phrases that were answered right at
  least once in this session, each playing on a tap.
- Layout: a group's screen is plan 44's phrases screen (header, list,
  pinned footer). The "You can now say" screen is the same screen with
  "You can now say" where "New lesson" stands, the lesson's title as
  the `h1`, no count and no segments, and "Continue" in the footer.
- Copy, all of it: "You can now say" and the existing "Practice these",
  "Continue", "Back", "New lesson". Anything else is missing copy:
  `/escalate`.

After the move lesson 2 has 8 grammar cards and 2 sound cards, lesson 3
has 4 grammar cards and 4 sound cards with the pairs on the last.

Not part of this plan: the planner (plan 48 keeps a never-answered
card in lesson order, which the groups rely on), the phrase row and the
pair tile (plan 44), the summary, new audio (the pairs keep their
words, so their clips exist), any other unit's content.

## Owns

- `content/unit-01.json`, `content/ids.lock.json` and
  `content/sound-notes.json` only if `pnpm content:check` asks for it,
  `src/generated/**` (by `pnpm content:build` only).
- `src/components/exercise/lesson-cards.ts`,
  `src/components/exercise/lesson-intro.tsx`,
  `src/components/exercise/lesson-progress.tsx`,
  `src/components/exercise/lesson-footer.tsx`,
  `src/components/exercise/phrase-list.tsx` and their tests; a new
  `src/components/exercise/phrase-groups.ts` with its test;
  `src/components/exercise/__fixtures__/lesson.ts`;
  `src/components/exercise/lesson-intro-demo.tsx`.
- `src/app/session/lesson-step.tsx`, `src/app/session/session-step.tsx`,
  `src/app/session/session-end.tsx`,
  `src/app/session/lesson-cards.content.test.ts`, a new
  `src/app/session/first-session.content.test.ts` (step 1),
  `src/app/session/lesson-intro.fixtures.ts`; new files in
  `src/app/session/` for the group screen and the "You can now say"
  screen, with their tests; the session tests in that folder only where
  they pass or look for these screens.
- `src/client/session-controller.ts` and its tests (only step 3:
  `markShown()` and the cap of a slice with a group screen).
- `src/app/dev/screens/page.tsx` and `src/app/dev/screens/page.test.tsx`
  (new states).
- `e2e/session.ts`, `e2e/lesson-intro.test.ts`, and other files in
  `e2e/` only on the lines that walk through a lesson.

## Read first

- `docs/plans/44-lesson-intro.md`, its mockup, `docs/decisions.md` UX8.
- `docs/content.md`; `content/unit-01.json` lessons `u01-1` to `u01-3`.
- `src/components/exercise/lesson-cards.ts`, `lesson-intro.tsx`,
  `phrase-list.tsx`, `phrase-row.tsx`.
- `src/app/session/session-step.tsx`, `card-step.tsx`, `session-end.tsx`,
  `shadow-lines.ts`, `session-loop.tsx`.
- `src/client/session-controller.ts` (`plan`, `shownAtMs`,
  `answerCard`); `src/domain/planner.ts` (`soundAfterNote`).
- `e2e/session.ts`, `e2e/lesson-intro.test.ts`.
- `.claude/rules/ui.md`, `.claude/rules/tests.md`.

## Steps

1. The content move, exactly as the goal lists it → verify: `pnpm
   content:check && pnpm content:build`; a script in the scratchpad
   prints that the blocks of `u01-1` to `u01-3` before and after are the
   same multiset (nothing dropped, doubled or edited), that `u01-1` has
   no `sound`, and that `u01-3`'s pairs are the five that were
   `u01-1`'s; `lesson-cards.content.test.ts` passes with its 3-to-8
   rule unchanged; `e2e/lesson-intro.test.ts` expects "1 of 4" and four
   screens; `src/app/session/first-session.content.test.ts` (app code
   may import the real content and the domain, domain tests may not)
   drives the whole first session through `createSessionController` on
   `CONTENT` with an empty progress and an injected clock (the lesson
   with `completeLesson()`, every card answered right) until the
   session ends, and asserts that no activity was `sound`.

2. Groups. `phrase-groups.ts` exports one pure function from a lesson
   to its groups of live items. `lessonCards` ends with the first group
   as its phrases screen; `LessonIntro` renders that group, and takes an
   optional group to show alone (the header with the lesson's title, the
   list, the footer with "Practice these", no "Back") → verify: tests
   for 1, 4, 5, 8, 9, 11, 13 and 16 items (1; 4; 3, 2; 4, 4; 3, 3, 3;
   4, 4, 3; 4, 3, 3, 3; 4, 4, 4, 4), for a lesson with no live items (no groups),
   for a removed item (left
   out before grouping), that the groups joined are the live items in
   order; `lesson-intro.test.tsx`: the last intro screen lists the first
   group only, and the group mode shows one group and calls `onPractise`.

3. A group shows before its first card. In the session, a card that was
   never answered (`reps` 0) and belongs to a group not yet shown in
   this round first shows that group's screen; "Practice these" then
   shows the card. The first group counts as shown when the intro ran in
   this round. The controller gets `markShown()`, which resets
   `shownAtMs`, and the card calls it when it appears, so the answer's
   `ms` does not include the group's screen. The time slice of a card
   that showed a group's screen is capped like a lesson's (plan 49's
   `LONG_SLICE_CAP_MS`), because reading and hearing four phrases and
   then answering can pass a minute → verify: session tests on the real lesson 1: intro, 4 cards,
   group 2, 4 cards, group 3, 3 cards; a round that starts with
   never-answered cards of a lesson from an earlier session shows their
   group first; a card answered before never triggers a group;
   controller tests that `ms` counts from `markShown()` and that a card
   slice with a group screen is capped at the long cap, one without at
   the card cap.

4. "You can now say". After the shadowing lines and before the summary,
   one screen per lesson introduced in this session with at least one
   phrase answered right in it; "Continue" moves on. A session without
   a new lesson goes straight on as today → verify: tests for a session
   with a lesson (the screen lists exactly the phrases answered right,
   in lesson order, and a tap plays one), without a lesson (no screen),
   and with a lesson whose cards were all wrong or never reached (no
   screen); `/dev/screens` has the states `lesson-group` and
   `can-now-say`.

5. E2E. `e2e/session.ts`: the helper that walks a session treats a
   group's screen like the intro (it is the "New lesson" region with
   "Practice these") and presses "Continue" on "You can now say".
   `lesson-intro.test.ts` at 375 × 812: the four intro screens as plan
   44 checks them, then the first card; after the fourth answer the
   second group's screen with 4 rows; the footer button in the viewport
   and no sideways scroll on a group's screen and on "You can now say";
   `expectNoSeriousViolations` on both → verify: `bash scripts/e2e.sh
   e2e/lesson-intro.test.ts` green in both projects; the full suite
   runs in the local gate.

## Finish (adds to implement-plan)

Screenshots from `pnpm build && pnpm start`, a fresh guest's first
session at 375 × 812, light and dark, into `<main
checkout>/.claude/review-assets/50-first-lesson/`: `intro-1`,
`intro-4-group-1`, `group-2`, `can-now-say`. The review runs four
lenses, the design lens against plan 44's mockup.

## Done when

- A fresh guest reaches the first phrase card after 4 screens, with no
  sound card and no sound drill in that session (step 1).
- Lessons 1 to 3 hold every block they held before, moved as listed
  (step 1).
- Every lesson's phrases come in groups of at most 4, each group shown
  right before its first card (steps 2, 3).
- A session that introduced a lesson ends with "You can now say" before
  the summary (step 4).
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns".
- The local gate is green on the pushed head and the four-lens review
  has no blocking findings.

## Commits

1. `feat(content): lesson 1 opens with three cards, its letters move to lessons 2 and 3`
2. `feat(ui): a lesson's phrases come in groups of up to four`
3. `feat(app): each group of phrases shows before its first card`
4. `feat(app): a lesson ends with what the learner can now say`
5. `test(test): e2e walks the first lesson group by group`

PR title: `feat(app): the first lesson gets to its phrases fast and teaches them in small groups`.

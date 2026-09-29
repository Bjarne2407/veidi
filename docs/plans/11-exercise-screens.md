# 11 exercise-screens

Wave 2 · depends on 04 · lane `ui` · branch `pr/11-exercise-screens` · coder `sonnet`

## Goal

Every exercise screen as a presentational component driven by props, built
against fixtures, not wired to the planner yet (that's 14). A `/dev/screens`
page shows each screen in each state.

## Owns

`src/components/exercise/**`, `src/app/dev/screens/page.tsx`,
`src/components/exercise/__fixtures__/**`.

## Read first

- `docs/design/spec.md`, `docs/design/mockups/round-5.html` screens 3–8, the answer
  sheets and the "End the session?" sheet (Beta items only).
- `docs/design/mockups/round-6.html`: flower meter in the exercise top bar, living
  penguin, `cover` pose after a wrong answer, kannel note per answer,
  offline pill.
- `src/contracts/activity.ts`, `content.ts`.
- `src/components/kit/**` from 04. Use kit components; don't restyle them
  locally.

## Steps

1. Lesson intro: grammar note, sound note, phrases with audio (normal and
   slow), recall step → verify: component test that every phrase has an
   audio button with an accessible name.
2. Word tiles card: tap to build, tap to remove, check → verify: test that
   the built sentence is passed to `onAnswer`.
3. Typing card (English → Estonian) with LetterBar; states empty, correct,
   almost, wrong with the answer in the bottom sheet → verify: test per
   state; Enter submits; focus stays in the input.
4. Cloze and dictation variants → verify: tests.
5. Sound drill: play, pick one of two, feedback → verify: test.
6. Dialogue: lines with audio, comprehension questions, score → verify:
   test.
7. Shadowing step and leave-session sheet → verify: tests.
8. Exercise top bar with FlowerMeter and offline pill; penguin reacts
   (`happy` right, `encourage` typo, `cover` wrong) and glances at placed
   tiles and the caret; answer callbacks trigger the kannel via a
   `onFeedback` prop, never importing `sound.ts` directly → verify:
   tests for pose per result and meter progress.
9. `/dev/screens` with every screen and state, light and dark → verify:
   Playwright screenshot at 375 px of each, attached to the PR for the
   design review lens.

## Commits

One per screen: `feat(ui): lesson intro` · `feat(ui): word tiles card` ·
`feat(ui): typing card` · `feat(ui): cloze and dictation` · `feat(ui):
sound drill` · `feat(ui): dialogue` · `feat(ui): shadowing and leave
session` · `feat(ui): exercise top bar and penguin reactions`.

## Done when

- The Estonian text is the largest element on every exercise screen
  (design rule), checked by the design lens against screenshots.
- The word-tile body uses `flex: 1 0 auto` (layout fix from round 6).
- No component imports from `src/domain`, `src/client` or `src/server`.
  Grading results come in as props.

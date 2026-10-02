# 44 lesson-intro

Wave 9 · depends on nothing open (main at 7d2162d or later) · lane `ui` · branch `pr/44-lesson-intro` · coder `sonnet`

This docs PR lands only the plan, its mockup and decision UX8. The
implementation PR on `pr/44-lesson-intro` turns the new lesson screen into
a run of cards, one idea per screen, and restyles what is on them; its
verifies (test output, the e2e runs, the screenshots' paths) go in that
PR's body.

## Goal

The new lesson screen was built from round 5's screen 3: a three-line
grammar note and four phrases. The real lessons carry far more (43
lessons: grammar notes of 800 to 2,450 characters with up to three
tables, a sound note with 0 to 7 word pairs, 8 to 16 phrases). Today all
of it is one scroll, the long prose is centred in a tinted panel, every
phrase row carries three 44 px controls, and "Practice these" is at the
very end. At `lg` the screen also asks for two columns inside the 560 px
exercise column (`ExerciseScreen` wraps it), which leaves 270 px each.

After this plan a new lesson is a run of screens with room on each: one
paragraph of the note per card, then the phrases, with the button always
in reach.

Decided by Bjarne on 2026-10-02, in the session that drew the mockups
(decision UX8); nothing in this list is reopened:

- The reference is `docs/plans/44-lesson-intro-mockup.html`, not round
  5's screen 3 and not the spec's "New lesson" rows. Open it in a
  browser; its CSS is the spec for sizes, colours and spacing, and every
  value in it is an existing token.
- Grammar: every paragraph of the note is one card, in the note's order.
  A table stays on the card of the paragraph before it. The first card
  carries the lesson's title over the first paragraph.
- Sound: the sound note's paragraphs are cards the same way, after the
  grammar cards. The word pairs sit on the last sound card, under its
  paragraph. A lesson without a `sound` has no sound cards.
- Phrases: the last screen is the list of phrases.
- One column at every size: the exercise column the screen already sits
  in. The two-column desktop layout goes.
- A card is centred between the header and the footer when it fits. A
  card that is taller than the screen starts at the top and scrolls with
  the page.
- Text is left-aligned. A paragraph alone on its card is 24 px; a
  paragraph with a title, a table or pairs on its card is 20 px.
  Estonian (`<i>` in the content) is semibold ink, not italic. Tables
  sit in a `--brand-soft` card with a hairline between rows.
- Above the card: the lesson's title (on the first screen "New lesson",
  because the title is on the card), the count "3 of 9", and one segment
  per screen.
- Sound pairs: each word is one tile, and the whole tile plays it. The
  slow button on pairs goes.
- Phrase rows: the whole row plays the phrase. The row that was tapped
  opens and shows "Slow" and "Report a mistake"; the other rows are
  closed. Starting a clip stops the one that was playing.
- A footer pinned to the bottom of the screen: "Back" from the second
  screen on, "Continue", and "Practice these" on the last screen.
- Copy, all of it: "New lesson", "{n} of {N}", "Continue", "Back",
  "Practice these", "Slow", "Report a mistake". Names for assistive
  technology: "New lesson" (the screen's region), "Phrases" (the list),
  "Play" (hidden prefix of a row's or a tile's name), "Play slowly" (the
  Slow pill). Anything else is missing copy: `/escalate`.

Known and accepted: a paragraph that talks about the table before it (51
of them, for example "Look at *ta elas*…" in u12-2) is on the next card,
one "Back" away from the table.

Not part of this plan: the planner, the time estimate of a lesson (P4,
plan 29), `completeLesson`, the content, the top bar, a keyboard
shortcut for Continue, a transition between cards, the lesson's
`situation` line (still not shown).

What the content can contain, counted over `content/unit-*.json` on
2026-10-02: a grammar note is a flat run of `<p>` and `<table>` blocks
and nothing else at the top level; inside them only `b`, `i`, `tr`, `td`
(no attributes, no `th`). Every note starts with a `<p>`, and no card
gets more than one table. Split by the rule above a lesson has 3 to 8
grammar cards (most have 4 to 6). A sound note is one or two `<p>`
with `b` and `i`. So a lesson is 6 to 11 screens, 9 for unit 1 lesson 1.
Table rows have 2 to 6 cells (6 in u09-1 and u09-4, 5 in u06-3, u08-2
and u08-4); the longest tables have 13 rows (u11-3, u11-4) and scroll.
Every pair has two words; u01-3 has a sound note and no pairs. The
component fixture's grammar still uses round 5's `.et`, `.arrow` and
`.chip` spans outside a paragraph; no lesson does.

## Owns

- `src/components/exercise/lesson-intro.tsx`, `lesson-intro.test.tsx`,
  `lesson-intro-demo.tsx`, `phrase-row.tsx`.
- New files in `src/components/exercise/`, one exported component, hook
  or function each, with their tests: the split (`lesson-cards.ts`), a
  card's note (`lesson-note.tsx`), the header (`lesson-progress.tsx`),
  the footer (`lesson-footer.tsx`), the pair tile
  (`sound-pair-tile.tsx`), the phrase list (`phrase-list.tsx`). The
  lead may merge or rename these to stay under lint's 60 lines per
  function and 300 per file; no other new files.
- `src/components/exercise/__fixtures__/lesson.ts`: two new exports
  (step 2). `LESSON_FIXTURE` is not changed.
- `src/components/kit/use-clip.ts` (new) with `use-clip.test.tsx`, and
  `src/components/kit/audio-button.tsx` (the hook moves out, nothing
  else).
- `src/components/report/report-button.tsx` and
  `report-button.test.tsx` (one optional prop, step 5).
- `src/app/session/lesson-step.tsx`.
- `src/app/dev/screens/page.tsx` and `page.test.tsx` (two new states).
- In `src/app/session/`: `session-feel.test.tsx`,
  `session-flight.test.tsx`, `session-entry.test.tsx`,
  `session-loop.test.tsx`, only the lines that pass or look for the
  lesson intro, one new helper file
  `src/app/session/lesson-intro.fixtures.ts`, and one new test
  `src/app/session/lesson-cards.content.test.ts` (step 2).
- In `e2e/`: `session.ts` (`currentStep` and two new helpers), a new
  `lesson-intro.test.ts`, and only the lines that pass or look for the
  lesson intro in `accounts.ts`, `client-cleanup.ts`,
  `csp-console.test.ts`, `day-one-gate.test.ts`,
  `delete-account.test.ts`, `invite-gate.test.ts`,
  `loading-hang.test.ts`, `offline.test.ts`, `report.test.ts`.

## Off limits

- Everything else. By name: `src/contracts/**`, `src/domain/**`,
  `content/**`, `docs/design/**`, `src/app/globals.css` (no new token,
  no new utility), `src/components/exercise/exercise-screen.tsx` and
  `exercise-top-bar.tsx`, `src/components/report/report-sheet.tsx`,
  `src/components/ui/button.tsx`, `e2e/axe.ts`.
- No new dependency, no new copy, no changed copy.
- An axe finding that is not about this screen is not this plan's to fix
  and never becomes an entry in `e2e/axe.ts`: `/escalate`.

## Read first

- `docs/plans/44-lesson-intro-mockup.html`, in a browser and as source.
- `docs/decisions.md` UX5 and UX8.
- `src/components/exercise/lesson-intro.tsx`, `phrase-row.tsx`,
  `lesson-intro.test.tsx`, `lesson-intro-demo.tsx`, `trusted-html.tsx`,
  `exercise-screen.tsx`, `sound-option.tsx` (how a tile is built),
  `use-play-all.ts`.
- `src/components/kit/audio-button.tsx` and `audio-button.test.tsx`.
- `src/components/report/report-button.tsx`, `report-sheet.tsx` (the
  `trigger` prop).
- `src/app/session/lesson-step.tsx`, `session-step.tsx`,
  `session-shell.tsx` (the session's scroller),
  `src/app/_learner/content.ts`.
- `src/components/settings/settings-page.tsx` (the module-level ref
  callback, step 3).
- `e2e/session.ts`, `e2e/report.test.ts`, `e2e/axe.ts`.
- `.claude/rules/ui.md`, `.claude/rules/tests.md`.
- `node_modules/next/dist/docs/` on `"use client"` before step 3.

## Steps

1. One clip at a time. `useClip` moves from `audio-button.tsx` to
   `src/components/kit/use-clip.ts`, with `SLOW_RATE` and the `Mode`
   type. Its source is given when playing, not when the hook is called:
   `useClip()` returns `{ playing, play }`, where `playing` is `{ src,
   mode } | null` and `play(src, mode, slowSrc?)` stops what the hook
   was playing and starts the new clip. `AudioButton` uses it with its
   own `src` and looks and behaves as before → verify:
   `src/components/kit/audio-button.test.tsx` passes with `git diff
   origin/main -- src/components/kit/audio-button.test.tsx` empty; new
   `use-clip.test.tsx` (the `Audio` stub the button's test uses): a
   second `play` pauses the first clip and `playing` names the second;
   `slow` without `slowSrc` sets `playbackRate` 0.65; `ended` and
   `error` set `playing` to null; unmount pauses.

2. The split and a card's note. `lesson-cards.ts` exports one pure
   function that turns a `Lesson` into its screens, in order: one card
   per grammar paragraph with a following table attached, one card per
   sound paragraph with `sound.pairs` on the last, then the phrases. It
   splits the HTML string at its top-level `<p>` and `<table>` blocks.
   If the blocks joined back do not equal the note (anything outside a
   `<p>` or `<table>`, as in `LESSON_FIXTURE`), the whole note is one
   card, so nothing is ever dropped. `lesson-note.tsx` renders one
   card's HTML through `TrustedHtml` with the mockup's `.card` rules as
   Tailwind classes on the wrapper (tokens only; the hairline is
   `border-brand/25`): left-aligned, `gap-5`, `text-ink-2`; `p` is
   `text-lg` at line height 1.45, or `text-xl` at 1.4 when the card is
   a single paragraph with no title and no pairs; `b` is ink; `i` is
   ink, semibold, not italic; `table` is `text-base`, full width on
   `bg-brand-soft` with `rounded-md` and the card's padding; `td` is
   left, top, `py-3`, `pr-3` except the last, the first cell ink and
   semibold; every row but the last has the hairline. The rules for
   `.et`, `.arrow` and `.chip` stay, for the fixture. New fixtures:
   `CARDS_LESSON_FIXTURE` (three grammar paragraphs, the second with a
   table; a sound note of two paragraphs with one pair; the items of
   `LESSON_FIXTURE`) and `WIDE_TABLE_LESSON_FIXTURE` (a grammar of one
   paragraph and the first three rows of u09-1's six-cell table, copied
   from `content/unit-09.json`) → verify: `lesson-cards.test.ts`: the
   cards fixture gives 3 grammar cards, 2 sound cards and the phrases, 6
   screens; the table is on the second card with its paragraph and
   nowhere else; the pair is on the last sound card only; without a
   `sound` there are 4 screens; a sound note without pairs gives its
   cards and no pair list; `LESSON_FIXTURE` gives one grammar card whose
   HTML is the whole note. `lesson-cards.content.test.ts`, over every
   lesson of `CONTENT`: the grammar cards' HTML joined is the lesson's
   `grammar`, the sound cards' joined is `sound.note`, there are 3 to 8
   grammar cards, and no card has two tables. `lesson-note.test.tsx`:
   each class rule above, `text-xl` only on the lone paragraph, and no
   `text-center`.

3. The run of screens. `LessonIntro` becomes a client component that
   holds the index of the current screen. Props stay as they are. Per
   the mockup:
   - The root is a `section` named "New lesson" and a flex column that
     fills the space under the top bar.
   - The header: on the first screen "New lesson" in the kicker's style
     and the title as the `h1` on the card (`text-3xl`, line height
     1.05, bold, tight tracking); on later screens the title is the
     `h1` in the kicker's style in the header. On the right "{n} of
     {N}". Under it one segment per screen, `aria-hidden`, `bg-ink` up
     to the current one, `bg-rule` after.
   - The card: `my-auto` between header and footer, `px-5`.
   - The footer: `sticky bottom-0`, `bg-paper`, a `border-rule` top
     hairline, "Back" (`Button` quiet) from the second screen on,
     "Continue" (`Button` accent, fills the rest), and on the last
     screen "Practice these", which calls `onPractise`.
   - On a change of screen the screen scrolls back to the top and the
     new card takes focus (`tabIndex={-1}`, no outline, `focus({
     preventScroll: true })`), so a screen reader starts at the card
     and a tall card's scroll position does not carry over. In a
     session the window is not what scrolls: `SessionShell` wraps every
     step in a fixed `overflow-y-auto` div. So scroll the card's
     scroller, which is its first ancestor whose computed `overflow-y`
     is `auto` or `scroll`, or the window when there is none (as on
     `/dev/screens`), with `scrollTo({ top: 0 })`. Use a ref callback
     that is one module-level function on an element keyed by the
     index (as `scrollIntoViewNearest` in `settings-page.tsx`), and
     nothing on the first render.
   - The `lg:grid-cols-2`, `lg:sticky`, `lg:max-w-(--w-page)` and
     `max-w-(--w-tablet)` classes go: the exercise column is the width.

   The sound card's pairs and the phrases screen keep today's markup for
   now (steps 4 and 5 change them). `LessonIntroDemo` can show the two
   new fixtures and `/dev/screens` gets the states `lesson-intro-cards`
   and `lesson-intro-wide-table`. The four `src/app/session` tests that
   click or expect "Practice these" go through a helper in
   `lesson-intro.fixtures.ts` that presses "Continue" until "Practice
   these" shows; `session-entry.test.tsx:117` and
   `session-loop.test.tsx:72` look for the "New lesson" region instead →
   verify: `lesson-intro.test.tsx` with the cards fixture, rendered
   inside a `div` with `style="overflow-y: auto"`, with
   `Element.prototype.scrollTo` and `window.scrollTo` stubbed (as
   `settings-page.test.tsx` stubs `scrollIntoView`): the first screen shows "New lesson", "1 of
   6", the title and the first paragraph only, and no "Back";
   "Continue" shows the second paragraph with the table and "2 of 6",
   "Back" returns; five "Continue" reach the phrases with "Practice
   these" and no "Continue"; `onPractise` is not called by "Continue"
   and is called once by "Practice these"; the segments number 6 and
   the filled ones match the index; without a sound note the count ends
   at 4; after a change `document.activeElement` is the card, the
   wrapping `div`'s `scrollTo` was called with `{ top: 0 }` and the
   window's was not, and neither focus nor scroll happened on the
   first render; rendered without the wrapping `div`, a change calls
   `window.scrollTo` with `{ top: 0 }`; there is exactly one `h1` on every screen and it
   holds the title; with `LESSON_FIXTURE` the count ends at 3. The test
   "lays out grammar-note tables…" is replaced by step 2's tests,
   because the table design changed (UX8): say so in the PR body.
   `page.test.tsx` lists the two new ids. From `pnpm build && pnpm
   start`, a Playwright script in the scratchpad opens `/dev/screens`
   at 375 px wide and prints, for the wide-table state, the table's
   `getBoundingClientRect()` and its card's: the table's right edge is
   at or inside the card's. If it is not, use `pr-2` and a table
   padding of `px-3`; still not → `/escalate` with the screenshot.
   `pnpm test` is green.

4. Sound pairs. Each pair is a row of two tiles (`sound-pair-tile.tsx`):
   a `button` on `bg-paper-2`, `rounded-md`, at least 64 px high, the
   speaker in a 36 px `bg-paper` circle, the word (`text-lg` semibold)
   over its English (`text-sm`, `text-ink-2`). Its name starts with a
   visually hidden "Play". Tapping it plays the word through the
   screen's one `useClip`; while it plays, the circle is `bg-brand
   text-brand-ink` and the waves pulse as in `AudioButton`. A word
   without audio is the same tile as plain text, no button, no circle →
   verify: tests that a tile's name is "Play" plus the word and its
   English, that a tap constructs `Audio` with the word's path and plays
   it, that tapping the other tile pauses the first, that the pair list
   has no "Play slowly" button, and that a word without audio renders no
   button.

5. Phrase rows. `phrase-list.tsx` holds which row is open (none at
   first) and the list's one `useClip`. `PhraseRow` becomes: an `li` on
   `bg-paper-2`, `rounded-md`, with a full-width `button` (speaker in a
   40 px circle, Estonian `text-lg` and `md:text-xl` semibold, English
   below; the name starts with a visually hidden "Play"). A tap plays
   the phrase at normal speed and opens the row; a tap on an open row
   plays it again. The open row is `bg-brand-soft` and shows, under the
   text and aligned with it, the "Slow" pill (`aria-label="Play
   slowly"`, plays at 0.65) and the report slot. A row without audio
   still opens, with no circle and no "Slow". `ReportButton` gets
   `variant?: "icon" | "pill"`: `pill` is the mockup's pill with the
   flag at 16 px and the visible words "Report a mistake"; `icon`, the
   default, is today's button unchanged. `lesson-step.tsx` passes
   `variant="pill"`. Pills are `min-h-11`, `rounded-pill`, `border-2
   border-brand/35`, `text-sm font-semibold text-ink`; the Slow pill is
   `bg-brand text-brand-ink` while the slow clip plays → verify: tests
   that no row is open at first and no "Play slowly" or report control
   is in the list; a tap on a row plays its path and opens it; a tap on
   a second row closes the first and pauses its clip; "Slow" sets
   `playbackRate` 0.65 on the open row's clip; the report slot renders
   only in the open row; a row without audio opens and has no "Slow";
   `report-button.test.tsx` has a case for `pill` (a button named
   "Report a mistake" with that text visible) and its existing cases
   pass unchanged.

6. E2E. In `e2e/session.ts`: `lessonIntro(page)` returns the screen's
   region (`getByRole("region", { name: "New lesson" })`),
   `practiseLesson(page)` presses "Continue" until "Practice these"
   shows and presses it, and `currentStep` finds the lesson by
   `lessonIntro`. The eight places that click "Practice these" from the
   intro call `practiseLesson` (`accounts.ts:30`,
   `client-cleanup.ts:124`, `day-one-gate.test.ts:55`,
   `delete-account.test.ts:183`, `loading-hang.test.ts:73`,
   `offline.test.ts:34`, `report.test.ts:40` and `:103`), and the six
   that only expect it expect `lessonIntro(page)` to be visible
   (`csp-console.test.ts:37` and `:41`, `delete-account.test.ts:107`,
   `invite-gate.test.ts:53`, `:78` and `:108`). Line numbers are main's
   at 7d2162d. If a test reports a phrase from the intro's row flag, it
   goes to the phrases screen, taps the row and uses the row's pill. No
   other assertion changes. New `e2e/lesson-intro.test.ts`, a fresh
   guest's first lesson at 375 × 812. The window does not scroll in a
   session, so the test measures the scroller: the first ancestor of
   `lessonIntro(page)` whose computed `overflow-y` is `auto` or
   `scroll` (`SessionShell`'s div), found with `evaluate`; finding none
   fails the test. The count starts at "1 of 9"; on each of the 9
   screens the footer's main button is `toBeInViewport({ ratio: 1 })`
   without scrolling, the scroller's `scrollWidth` is not more than its
   `clientWidth`, `document.documentElement.scrollWidth` is not wider
   than the viewport and `expectNoSeriousViolations(page)` passes, on
   the phrases screen also with one row open; on screens 1 to 8 the
   scroller does not scroll (its `scrollHeight` is not more than its
   `clientHeight`); "Back" from the second screen shows the title card
   again; on the phrases screen, with the scroller scrolled to the
   bottom and its `scrollTop` above 0, "Back" lands on the card before
   it with the scroller's `scrollTop` at 0; "Practice these" leads to a
   card or a sound drill (`currentStep` is not `lesson`). A card of
   lesson 1 that does scroll at this size is a design finding, not a
   reason to drop the assertion: `/escalate` with the screenshot →
   verify: `bash
   scripts/e2e.sh e2e/lesson-intro.test.ts` green in both projects;
   `grep -rn "Practice these" e2e | grep -v "e2e/session.ts\|e2e/lesson-intro.test.ts"`
   prints nothing; the full suite runs in the local gate.

## Finish (adds to implement-plan)

Screenshots (Finish 3), from `pnpm build && pnpm start`, a fresh guest's
first lesson, into `<main checkout>/.claude/review-assets/44-lesson-intro/`:
at 375 × 812, light and dark, `card-1`, `card-2`, `card-3` (the table),
`card-8` (the pairs), `phrases` and `phrases-open` (after a tap on the
second row), each the viewport, not a full-page shot; at 1280 × 800,
light, `desktop-card-3` and `desktop-phrases-open`; and `wide-table-375`
from `/dev/screens`. The review runs four lenses, the design lens
included, against `docs/plans/44-lesson-intro-mockup.html`.

## Done when

- A new lesson opens on the title card; "Continue" and "Back" move
  through the cards in the note's order; "Practice these" is only on the
  last screen and starts the recall exercises as before (steps 3, 6).
- For every lesson in the content the cards hold the whole grammar note
  and the whole sound note, nothing dropped or doubled (step 2).
- At 375 × 812 the footer's button is in view on every screen without
  scrolling, nothing scrolls sideways, the first lesson's 8 cards fit
  the screen, and axe finds nothing serious on any screen (step 6, both
  projects).
- The six-cell table fits its card at 375 px (step 3).
- A sound tile and a phrase row each play on a tap, and only one clip
  plays at a time (steps 1, 4, 5).
- "Slow" and "Report a mistake" show only on the open phrase row, and a
  report sent from there still carries the phrase (step 5, and the
  existing report tests).
- `git diff --stat origin/main...HEAD -- . ':!docs'` lists only files
  under "Owns".
- The screenshots exist and their paths are in the PR body.
- `bash scripts/ci-local.sh` is green.
- The local gate is green on the pushed head (`bash
  scripts/local-gate.sh`).
- The four-lens review has no blocking findings.

## Commits

1. `refactor(ui): useClip is its own hook and plays one clip at a time`
2. `feat(ui): a lesson's notes split into cards, one paragraph each`
3. `feat(ui): the new lesson is a run of cards with a pinned footer`
4. `feat(ui): a sound pair's words are tiles that play on a tap`
5. `feat(ui): a phrase row plays on a tap and opens for slow and report`
6. `test(test): e2e steps through the lesson cards and checks each screen`

PR title: `feat(ui): the new lesson is a run of cards, one idea per screen`.

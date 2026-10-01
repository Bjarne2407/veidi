# 27 ui-follow-ups

Wave 6 · depends on 18 · lane `ui` · branch `pr/27-ui-follow-ups` · coder `sonnet`

## Goal

The small UI answers Bjarne gave on 2026-10-01 for questions plans 17, 18,
23 and 24 left as built, in one PR, one commit per item.

## Owns

`src/components/save-progress/` (copy and the log-in sub-line prop),
`src/components/home/minutes-option.tsx`,
`src/components/progress/streak-panel.tsx`,
`src/components/exercise/lesson-intro.tsx` (grammar-note tables),
`src/components/exercise/dictation-card.tsx`, `typing-card.tsx`,
`prompt-panel.tsx` and `answer-box.tsx` (the compact state and focus
only), `src/components/kit/audio-button.tsx` (a 56 px size and keeping focus
off the button on press only),
`src/app/_learner/penguin-talk.ts` (`homePenguinWords`, the length
filter), `src/components/kit/live-penguin.tsx` (bubble wrap only), `e2e/axe.ts` (the minutes-option exclusion only),
`src/app/admin/admin-nav.tsx` (the two links and the wrap only), and the
tests next to each.

## Read first

- blocked.md State lines: "23 save-login · 2026-10-01 02:52",
  "18 e2e · 2026-10-01 03:32", the five "24 ui-pass · 2026-10-01 04:06"
  entries, "17 admin-analytics nav links · 2026-10-01 06:54". They are
  the spec.
- `docs/design/spec.md`, `docs/design/mockups/round-5.html` (dictation
  `.compact`).

## Steps

1. Log-in sub-line: in log-in mode and the gate's "I already have an
   account" state, the email step shows "Enter the email you saved your
   progress with. We'll send you a 6-digit code." instead of the save
   sub-line → verify: component tests for both entry points.
2. Selected minutes option: drop `opacity-90` on the small line, and drop
   the matching `color-contrast` exclusion from `e2e/axe.ts` (the Base UI
   focus-guard exclusion stays) → verify: the axe e2e check passes
   without that exclusion.
3. Streak panel: "Longest so far: 1 day" for 1, "N days" otherwise →
   verify: test for 1 and for 2.
4. Grammar-note tables: left-aligned cells, a fixed letter column and a
   small row gap → verify: test on the rendered table's classes; 375 px
   screenshots of unit 1 lesson 1, light and dark, in
   `.claude/review-assets/27-ui-follow-ups/`.
5. Dictation: on a phone, while its answer box has focus, the prompt
   panel switches to round 5's `.compact` row (label left, 56 px play and
   "slow" right). Play and "slow" in the compact row don't take focus
   from the answer box (`onMouseDown` + `preventDefault`, as
   `CheckBar` does), so a tap doesn't close the keyboard or swap the
   panel back under the finger; other typed exercises keep the tall
   panel → verify: tests that a dictation card on a phone-width viewport compacts
   on focus and expands on blur, that the same card at desktop width stays
   tall on focus, and that a plain `TypingCard` (the translate card, in
   `typing-card.test.tsx`) stays tall on focus on a phone, so the compact
   state can't leak from the shared `TypingCard`/`AnswerBox` code to
   other typed exercises, and that with the box focused on a phone
   width, pressing Play, and pressing "slow", each leaves the box focused,
   the panel compact and the clip playing; screenshot of the compact state.
6. Home penguin: in `homePenguinWords`, drop phrases over about 20
   characters from the pool before the last-10 slice, and fall back to
   `PENGUIN_WORDS` when the filtered pool is empty; the bubble may wrap at
   the screen edge → verify: tests for a mixed pool (only short phrases
   come back), an all-long pool (falls back to `PENGUIN_WORDS`, never
   `[]`), and that a pool of more than 10 short phrases followed by 10
   or more long ones returns the latest 10 short ones, in order (fails if
   the slice runs before the filter); screenshot at
   375 px.
7. Admin nav: `LINKS` in `admin-nav.tsx` gains "Analytics"
   (`/admin/analytics`) and "Content" (`/admin/content`) after "Users",
   and the `<nav>` gets `flex-wrap` so the five links wrap to a second
   row on a phone instead of overflowing → verify: `admin-nav.test.tsx`
   finds all five links with their hrefs, `aria-current="page"` on
   `/admin/analytics` and on `/admin/content` when the pathname matches,
   and `flex-wrap` on the nav; screenshot of `/admin` at 375 px with no
   horizontal scroll.

"Sep 7" on progress stays (P14); no change.

## Done when

- All seven verifies pass; `bash scripts/ci-local.sh` green.

## Commits

`feat(ui): log-in sub-line` · `fix(ui): minutes option contrast` ·
`fix(ui): one day of streak` · `fix(ui): grammar-note tables` ·
`feat(ui): compact dictation panel with the keyboard` · `fix(ui): short
phrases in the home penguin bubble` · `feat(admin): analytics and content
in the admin nav`.

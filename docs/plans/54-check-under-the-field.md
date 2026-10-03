# 54 check-under-the-field

Wave 12 · depends on nothing (merges after 53 if both are open) · lane `ui` · branch `pr/54-check-under-the-field` · coder `sonnet`

## Goal

Bjarne on 2026-10-03: on the typing and gap cards the Check button is
buggy and looks bad on a phone. It sits at the bottom of the screen, or
under the keyboard. A read of the code the same day found why, and what
else is wrong on those two cards:

- The letter bar and Check are pinned to the bottom of the card (a
  `grow md:hidden` spacer above `CheckBar`). The session shell ends above
  the keyboard through `--kb-offset` (`use-keyboard-offset.ts`,
  `keyboard-offset.ts`). Android shrinks the layout itself
  (`interactiveWidget: "resizes-content"`), but iOS Safari ignores that
  setting. On iOS the offset is measured from `visualViewport` and comes
  out wrong once iOS scrolls the visual viewport to show the focused
  field. The bar then lags, jumps, or sits under the keyboard.
- Nothing focuses the field when a card opens, so the keyboard starts
  closed and Check sits at the very bottom, far from the field.
- Tapping Check while it's disabled closes the keyboard:
  `disabled:pointer-events-none` means the `onMouseDown` that keeps focus
  never runs.
- The fields set no `enterKeyHint` and no `autoCorrect="off"`. iOS can
  rewrite Estonian into English, and the return key isn't labelled as
  the action.
- Enter submits during composition: there's no `isComposing` guard, so
  Enter in the middle of a dead-key accent checks a half-typed answer.
- The answer box is two fixed lines with `overflow-hidden` and clips a
  longer answer.
- The feedback sheet is `absolute bottom-0` of `ExerciseScreen`. When the
  card is taller than the screen, it opens below the fold.

Decided by Bjarne on 2026-10-03 (`docs/decisions.md` UX10):

- On a touch screen there's no letter bar. Holding a key on the phone's
  own keyboard gives õ ä ö ü š ž. Where the pointer is a mouse, the
  letter bar stays, because nobody knows the key combinations there.
- Check sits right under the answer at every size: full width on a phone,
  in one row with the letter bar from md up (as the tablet and desktop
  column already is). Nothing is pinned above the keyboard, and
  `--kb-offset` goes away.
- The keyboard's own key checks the answer, and Enter does the same on a
  desktop.

Not part of this plan: `exercise-screen.tsx`, `exercise-top-bar.tsx`,
`session-step.tsx`, `session-loop.tsx` (plan 51 and plan 50); the
gesture handlers in `session-shell.tsx` (plan 53); tile, drill and
dictation layout beyond the shared feedback sheet; any copy.

## Owns

- `src/components/exercise/check-bar.tsx`, `typing-card.tsx`,
  `cloze-card.tsx`, `answer-box.tsx`, `gap-input.tsx`,
  `feedback-sheet.tsx` and their tests.
- `src/components/kit/letter-bar.tsx` and its test (only if the hiding
  sits there, see step 1).
- `src/app/session/session-shell.tsx` except the gesture handlers (plan
  53), `src/app/session/use-keyboard-offset.ts`,
  `src/app/session/keyboard-offset.ts` and their tests (deleted).
- `src/app/layout.tsx`: the viewport line and its comment.
- `e2e/` only on lines that rely on the bar's place or on `--kb-offset`,
  if any (none found on 2026-10-03).
- Screenshots in the PR body.

## Read first

- `docs/decisions.md` UX5 and UX10; `docs/design/spec.md` (the exercise
  row of the layout table, "Answer box", "Letter bar", "Feedback sheet").
- The files under "Owns", plus `src/components/exercise/exercise-screen.tsx`
  (read only, the sheet's old positioning parent) and
  `src/components/exercise/word-tiles-card.tsx` and
  `sound-drill-card.tsx` (they use the same sheet).
- `.claude/rules/` for `src/components`. Next.js 16's viewport docs in
  `node_modules/next/dist/docs/` before touching `layout.tsx`.

## Steps

1. The letter bar only where the pointer is fine. `CheckBar` hides the
   letter bar with Tailwind's `pointer-coarse:` variant (CSS, no JS, no
   hydration flash). The bar keeps its keys and its caret insert where
   it shows → verify: a test asserts the bar's wrapper has the
   `pointer-coarse:hidden` class. A Playwright screenshot of a typing card
   on `webkit-iphone-15` shows no letter bar, and a 1280 px desktop
   screenshot without touch shows it.

2. Check under the answer. The `grow md:hidden` spacer goes from both
   cards, so `CheckBar` sits directly below the answer box or the
   sentence with the gap: full width on a phone, in one row with the
   letter bar from md up, as today. A disabled Check no longer drops the
   keyboard: the focus guard sits on the wrapper, which still gets the
   pointer while the button has `pointer-events: none`, or the button
   uses `aria-disabled` and ignores the click. Pick one and say why in
   the commit → verify: component tests that Check comes after the field
   in the DOM with no spacer, and that a pointerdown on a disabled Check
   leaves focus in the field. Screenshots at 390 px with the keyboard
   closed and on iPhone 15 with the field focused: Check visible above
   the keyboard.

3. The field opens ready to type. On mount, the typing and gap cards
   focus their field (`focus({ preventScroll: true })`). Both fields get
   `enterKeyHint="done"`, `autoCorrect="off"` (they already have
   `autoCapitalize="off"` and `spellCheck={false}`). Enter checks only
   when `!e.nativeEvent.isComposing` and `e.keyCode !== 229`. iOS may not
   raise the keyboard for a focus that doesn't come from a tap. If a real
   iPhone shows that, keep the focus (it's right on desktop and Android),
   add no workaround, and say so in the PR body → verify: tests that the
   field has focus after mount, that Enter while composing does nothing
   and Enter after it checks, and the three attributes are present.

4. The answer box grows. The textarea starts at two lines and grows with
   the answer up to four, then scrolls. Use `field-sizing: content` if
   the browsers in `playwright.config.ts` support it (check caniuse and
   the WebKit release notes, put the link in the commit), otherwise size
   it from `scrollHeight` on change → verify: a test with a long answer
   shows no clipping (the height grows, `overflow` isn't hidden past four
   lines), and a screenshot with a three-line answer.

5. The feedback sheet stays on screen. `FeedbackSheet` is `fixed` to the
   bottom of the viewport instead of `absolute` in `ExerciseScreen`. It
   keeps its look, its md bar layout aligned to the exercise column, its
   34 px bottom room for the home indicator and its slide-in. This
   covers the tile and drill cards too → verify: a component test that
   the sheet is `fixed` and `bottom-0`. Screenshots of a typing card
   whose content is taller than a 390 × 664 screen, after a check: the
   whole sheet is on screen. Tile and drill screenshots unchanged
   otherwise.

6. No keyboard measuring. `SessionShell` is `fixed inset-0` without
   `--kb-offset`. `use-keyboard-offset.ts`, `keyboard-offset.ts` and
   their tests are deleted. `layout.tsx` keeps
   `interactiveWidget: "resizes-content"` (Android then scrolls the
   shell rather than covering it) with a comment that no longer mentions
   the letter bar → verify:
   `grep -rn "kb-offset\|keyboardOffset\|useKeyboardOffset" src` prints
   nothing, `pnpm knip` is clean, and the comment reads right.

7. The whole run → verify: `pnpm typecheck`, `pnpm lint`, `pnpm test`,
   and `bash scripts/e2e.sh` are green. The PR body has screenshots of
   the typing card and the gap card on `webkit-iphone-15` (field focused)
   and at 1280 px, each before and after a check.

## Done when

- On a phone the typing and gap cards show the field, then Check right
  under it, no letter bar. On a desktop the letter bar and Check sit in
  one row under the field (steps 1, 2).
- The field has focus on open, the keyboard's key and Enter check, and
  an accent in progress never checks (step 3).
- A long answer isn't clipped, and the feedback sheet is always fully on
  screen (steps 4, 5).
- Nothing in `src/` measures the keyboard (step 6).
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns".
- The local gate is green on the pushed head (`bash
  scripts/local-gate.sh`) and the review has no blocking findings.

## Commits

1. `feat(ui): no letter bar on touch screens, Check right under the answer`
2. `fix(ui): typed fields open focused, check on the keyboard key, never mid-accent`
3. `fix(ui): the answer box grows with a long answer`
4. `fix(ui): the feedback sheet is pinned to the screen, not the card`
5. `refactor(app): the session shell no longer measures the keyboard`

PR title: `feat(ui): Check sits under the answer and the phone keyboard does the letters`.

# 59 listening-off-and-dont-know

Wave 15 · built inside plan 58 (Bjarne, 2026-10-03): no branch, worktree or PR of its own. Plan 58's Order and Owns say when and where each step below runs.

## Goal

Feedback from a beta tester: on a bus or in a library you can't play
sound, and the app keeps asking you to listen. And when you don't
remember a phrase, the only way on is to type something wrong. This
plan adds a way to turn listening exercises off, and an "I don't know"
on every card that shows the answer.

Decided by Bjarne on 2026-10-03 (decision UX11); nothing in this list
is reopened:

- **Listening off.** A device setting, `listening`, default on, kept in
  `veidi.device-settings.v1` like the others (a missing field reads as
  on, so saved settings from before stay valid). It stays off until the
  learner turns it back on in Settings.
- **Settings.** In the sessions group, a switch row "Listening
  exercises" with the sub line "Off when you can't play sound".
- **"Can't listen now".** A link-styled button on every exercise that
  needs hearing: the dictation card, the sound drill, the dialogue's
  listening quiz and shadowing. A tap turns `listening` off, skips that
  exercise with no answer logged (the card stays due), and opens a
  bottom sheet in the feedback sheet's style: title "Listening is off",
  text "You can turn listening exercises back on in Settings.", one
  button "Continue". After Continue the session goes on without
  listening.
- **What listening off changes.** A card that would be dictation gets
  gap fill if the item has a gap, else the whole phrase, as `modeFor`
  picks for the other review cards. The unit test (plan 57) does the
  same for its questions, including those still ahead when the learner
  taps "Can't listen now" mid-test; the test keeps its 20 questions.
  Sound drills, the dialogue's listening quiz and shadowing are left
  out. No phrase plays by itself (as with "Play phrases automatically"
  off); a tap on a play button still plays.
- **"I don't know".** A link-styled button under Check on the word
  tiles, typing, gap and dictation cards, in the unit test too. A tap
  shows the usual wrong-answer sheet ("Not quite. The answer is" and
  the answer) and logs an ordinary wrong answer: `result: "wrong"`,
  `rating: 1`, no `answer`, the time taken as `ms`. So the card comes
  back as a wrong card does, and in the unit test it counts as wrong.
  No contract change.
- Copy is the strings in this list. Anything else is missing copy:
  `/escalate`.

Not part of this plan: the "Sounds" and "Vibration" settings, a timer
that turns listening back on, an account-wide setting, the admin.

## Owns

- `src/client/device-settings.ts`, `src/client/use-device-settings.ts`
  and their tests.
- `src/domain/planner.ts` (listening off in `Session` or the planner's
  inputs, `modeFor`, the drill, dialogue and shadowing picks) and
  `src/domain/planner*.test.ts`.
- `src/domain/unit-test.ts` and its test (the question modes).
- `src/client/session-controller.ts` and its tests (skip without an
  answer, "I don't know" as a wrong answer, listening off mid-session).
- `src/app/session/card-step.tsx`, `src/app/session/sound-step.tsx`,
  `src/app/session/dialogue-step.tsx`, `src/app/session/session-end.tsx`,
  `src/app/session/session-loop.tsx`, `src/app/session/session-step.tsx`
  and their tests.
- `src/components/exercise/word-tiles-card.tsx`,
  `typing-card.tsx`, `cloze-card.tsx`, `dictation-card.tsx`,
  `check-bar.tsx`, `sound-drill-card.tsx`, `listening-quiz.tsx`,
  `shadowing-card.tsx`, `answer-result-sheet.tsx`, `feedback-sheet.tsx`
  and their tests and demos; new `listening-off-sheet.tsx` with its
  test.
- `src/components/settings/sessions-group.tsx`,
  `src/components/settings/settings-page.tsx`,
  `src/app/settings/settings-entry.tsx` and their tests.
- `src/app/dev/screens/` (new states).
- New `e2e/listening-off.test.ts`; `e2e/session.ts` only to tap the new
  buttons.

Off limits: everything else. By name: `src/contracts/**`, `content/**`,
`src/server/**`, `src/app/globals.css` (no new token), `src/client/sound.ts`.

## Read first

- `docs/decisions.md` P15, P19, UX5, UX10, UX11.
- `src/client/device-settings.ts`, `src/components/settings/sessions-group.tsx`.
- `src/domain/planner.ts` (`Session`, `newSession`, `planNext`, `modeFor`,
  `soundAfterNote`, `planExtra`, `dialogueFor`), `src/domain/unit-test.ts`.
- `src/client/session-controller.ts` (`answerCard`, `next`).
- `src/app/session/card-step.tsx`, `src/app/session/session-step.tsx`,
  `src/components/exercise/typing-card.tsx`,
  `src/components/exercise/feedback-sheet.tsx`,
  `src/components/exercise/answer-result-sheet.tsx`.
- `.claude/rules/domain.md`, `.claude/rules/ui.md`, `.claude/rules/tests.md`.

## Steps

1. The setting → verify: `device-settings` tests that `listening`
   defaults to on, that saved settings without the field read as on, and
   that it round-trips; a Settings component test that the "Listening
   exercises" row with its sub line toggles and saves.
2. The planner and the unit test without listening → verify: domain
   tests that with listening off no card gets `dictate` (over a spread
   of ids and reps), a dictation card gets `cloze` with a gap and
   `produce` without, no sound drill, dialogue or shadowing is planned,
   the unit test keeps 20 questions with none in `dictate`; and that
   with listening on every existing test is unchanged.
3. The controller → verify: controller tests that "I don't know" logs
   one answer event `result: "wrong"`, `rating: 1`, no `answer`, and
   the card comes back as after a wrong answer; that "Can't listen now"
   logs nothing for the skipped exercise, saves `listening` off, and the
   next activity has no listening; the same mid unit test, with the
   test still at 20 questions and the skipped one asked as a typed
   question.
4. The screens → verify: component tests that "I don't know" sits under
   Check on the tiles, typing, gap and dictation cards and opens the
   wrong-answer sheet with the answer; "Can't listen now" shows on the
   dictation card, sound drill, listening quiz and shadowing and opens
   the "Listening is off" sheet with its text and "Continue"; nothing
   plays by itself with listening off. `/dev/screens` gains
   `card-dont-know`, `listening-off-sheet`, `settings-listening-off`.
5. E2E: a guest at 375 × 812 starts a session, taps "I don't know" on a
   card and sees the answer; on a dictation card (seeded review state)
   taps "Can't listen now", sees "Listening is off" and Continue, and
   gets no listening exercise for the rest of the session; Settings
   shows "Listening exercises" off, turning it on brings dictation back;
   axe has nothing serious on the sheet and Settings → verify:
   `bash scripts/e2e.sh e2e/listening-off.test.ts` green in both
   projects; the full suite in the local gate.

## Finish (adds to implement-plan)

Screenshots from `pnpm build && pnpm start` into `<main
checkout>/.claude/review-assets/59-listening-off-and-dont-know/`: at
375 × 812, light and dark, the three new `/dev/screens` states and a
dictation card showing both links. The review runs four lenses, the
design lens against round 5 and plan 58's mockup (the links are the
existing link-styled button, no new look).

## Done when

- Listening can be turned off from any listening exercise and from
  Settings, and back on in Settings (steps 1, 3, 4).
- With it off, no exercise needs sound, in sessions and the unit test
  (step 2).
- "I don't know" shows the answer and counts as wrong (steps 3, 4).
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns".
- The local gate is green on the pushed head and the four-lens review
  has no blocking findings.

## Commits

1. `feat(client): a device setting turns listening exercises off`
2. `feat(domain): no listening exercises while listening is off`
3. `feat(app): "I don't know" and "Can't listen now" in the session`
4. `feat(ui): the buttons, the listening-off sheet and the settings row`
5. `test(test): e2e for listening off and "I don't know"`

PR title: `feat(ui): turn listening off, and "I don't know" shows the answer`.

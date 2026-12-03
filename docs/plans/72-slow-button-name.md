# 72 slow-button-name

Wave 22 · depends on nothing · lane `ui` · branch `pr/72-slow-button-name` · coder `sonnet`

## Goal

Issue #205. axe-core 4.14 adds the `label-content-name-mismatch` rule
(WCAG 2.5.3, label in name). It flags the two slow-play buttons: the
visible text is "slow" / "Slow", but the accessible name is "Play slowly",
so a voice-control user saying "click slow" may not hit the button.

Bjarne's decision of 2026-12-03: drop the `aria-label`, so the accessible
name is the visible text. No new copy.

- `src/components/kit/audio-button.tsx`: the slow button shows "slow" and
  has `aria-label="Play slowly"`.
- `src/components/exercise/phrase-row.tsx`: the slow button shows "Slow"
  and has `aria-label="Play slowly"`.
- `src/components/exercise/shadowing-card.tsx` finds the kit's slow button
  with the selector `button[aria-label="Play slowly"]` and clicks it on
  mount. That selector stops matching once the label is gone.

#204 kept `@axe-core/playwright` on 4.13.0 so the security update could
ship; this plan bumps it to the latest 4.14 release, which turns the rule
on in every e2e axe check.

Not part of this plan: other copy, other buttons, any other axe rule a
bump might bring (a new finding outside these buttons is an escalation).

## Owns

- `src/components/kit/audio-button.tsx` and its test.
- `src/components/exercise/phrase-row.tsx`, `shadowing-card.tsx` and their
  tests.
- The unit tests that query the slow button by the name "Play slowly":
  `src/components/exercise/sound-drill-card.test.tsx`,
  `dictation-card.test.tsx`, `phrase-list.test.tsx`,
  `listening-quiz.test.tsx`, `lesson-intro.test.tsx`,
  `src/components/home/word-of-the-day.test.tsx`.
- `package.json` (the `@axe-core/playwright` version only) and
  `pnpm-lock.yaml`.
- Off limits: `src/contracts/**`, `src/domain/**`, `src/server/**`, every
  e2e test, everything else.

## Read first

- Issue #205 (`gh issue view 205`).
- `docs/design/spec.md`, the Audio button row in "Components".

## Steps

1. Names. Drop `aria-label="Play slowly"` from both slow buttons. The
   shadowing card finds the kit's slow button without the label (a
   `data-` attribute on the kit button, or the button's role and name
   inside its own container). Every unit test that asked for "Play
   slowly" asks for the visible name ("slow" or "Slow"). → verify:
   `rg -n "Play slowly" src` prints nothing; `pnpm test` green;
   the shadowing card test still proves the slow button plays on mount.

2. axe. Bump `@axe-core/playwright` to the latest 4.14 release
   (`pnpm add -D @axe-core/playwright@^4.14`). → verify:
   `pnpm ls @axe-core/playwright` shows 4.14.x; `bash scripts/e2e.sh`
   green on both projects, `e2e/lesson-intro.test.ts` included.

## Commits

1. `fix(ui): slow buttons are named by their visible text`
2. `chore(test): axe-core 4.14 with the label-in-name rule`

## Done when

Every verify above holds, `pnpm typecheck`, `pnpm lint` and `pnpm knip`
are clean, the head commit carries `local-gate`, and the PR body says
`Closes #205`.

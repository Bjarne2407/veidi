# 14 session-wiring

Wave 4 · depends on 09, 10, 11, 13 · lane `integration` · branch `pr/14-session-wiring` · coder `sonnet`

## Goal

The app works end to end in a browser: first visit creates a guest and
starts lesson 1, a session runs on the planner, answers become events,
the summary and progress page show real state.

## Owns

`src/app/page.tsx`, `src/app/session/**`, `src/app/progress/**`,
`src/app/settings/**`, `src/client/session-controller.ts`,
`src/client/device-settings.ts` and their tests.

## Read first

- `docs/product.md` Milestones (beta session flow, first visit, session end).
- `src/domain/planner.ts`, `grading.ts`, `reducer.ts`;
  `src/client/use-progress.ts`; the exercise and home components.

## Steps

1. Session controller: holds the session object, asks `planNext`, grades
   answers, records events via `useProgress`, logs `time` events, ends on
   budget → verify: unit test driving a fake 5-minute session to the
   summary.
2. First visit: no picker, Start → anonymous sign-in → lesson 1 → after it
   the save-your-progress prompt (from 08), skippable that day. From the
   next day (4 am rollover, first event's day key) a guest sees the same
   screen as a gate before anything else, with a quiet "I already have an
   account" (A4) → verify: component test with mocked auth client,
   including a guest whose first event was yesterday.
3. Home and session routes wired; minutes choice saved to settings →
   verify: reload keeps the choice.
4. Summary and progress routes wired to real state; word of the day from
   a started unit → verify: test.
5. Feel: answer feedback drives `sound.ts` (rising run, reset on wrong)
   and the penguin; the meter's progress comes from the session budget;
   device settings (sounds, auto-play, vibration, theme) in
   `localStorage` via `device-settings.ts` → verify: controller test that
   three right answers then a wrong one produce notes 1, 2, 3, then the
   low D.
6. Manual check in the OpenNext preview (`pnpm preview`) on a 375 px
   viewport: a full 5-minute session, then reload → verify: progress
   survives; attach screenshots to the PR.

## Commits

`feat(client): session controller` · `feat(app): first visit flow` ·
`feat(app): home and session routes` · `feat(app): summary and progress`
· `feat(app): sound, penguin and meter wiring`.

## Done when

The OpenNext preview check passes and is documented in the PR body.

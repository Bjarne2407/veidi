# 69 letters-and-sync-line

Wave 20 · depends on 67 · lane `ui` · branch `pr/69-letters-and-sync-line` · coder `sonnet`

## Goal

Bjarne's decisions of 2026-10-31 (blocked.md "review-2026-10-31" B5 and
D6). Two small things a learner meets every day:

1. **š and ž on the letter bar.** The bar has only õ ä ö ü
   (`src/components/kit/letter-bar.tsx:5`), but gap fills such as `Tšau`
   (c02-1-07), `oranžid` (c05-3-12) and `šokolaadi` (c10-1-15) need š and
   ž. The bar gets six keys: õ ä ö ü š ž, in that order. Six keys of
   today's `w-13` don't fit 375 px with the page gutter (6 × 52 + 5 × 8 =
   352 px); use `w-11` (44 px, still the touch minimum) or let the gap
   shrink, whichever keeps the row on one line at 375 px.
2. **A line when progress stops saving.** When the server refuses the
   session (401 or 409), the sync engine halts for good
   (`src/client/sync.ts:17`) and `useProgress` reports
   `status.state === "halted"`, but no screen shows it, so answers pile
   up on the device unseen. From now on home and a running session show
   one quiet line:
   "Not saved. Log in again to keep your progress."
   with a "Log in" button to `/save?mode=login`.
   On home it sits under the app bar; in a session it sits where the
   offline pill sits in `exercise-top-bar.tsx` (the same look as the
   offline note). Both are the words above, nothing else.

If a guest (no saved account) can reach the halted state, "Log in again"
is wrong for them: `/escalate` with how it happens instead of inventing
other copy.

Not part of this plan: the offline pill, Settings, sync behaviour,
retries, any other copy.

## Owns

- `src/components/kit/letter-bar.tsx` and its tests,
  `src/components/kit/audio-letters-demo.tsx` if it lists the letters.
- A new `src/components/home/sync-halted-line.tsx` (the shared line) and
  its test.
- `src/components/home/home.tsx` or `home-app-bar.tsx`, and
  `src/components/exercise/exercise-top-bar.tsx`, only to place the line,
  and their tests.
- `src/app/_learner/home-entry.tsx`, `src/app/session/session-entry.tsx`
  only to pass `status` down.
- `src/app/dev/screens/**` for the new states.
- e2e: one test that forces a 401 on `POST /api/events` and sees the line.
- Off limits: `src/contracts/**`, `src/client/**`, `src/domain/**`,
  `src/server/**`, everything else.

## Read first

- `.claude/rules/ui.md`, `docs/design/spec.md`, and
  `docs/plans/51-lesson-or-review-mockup.html` (home).
- `src/client/sync.ts` (the halted state), `src/client/use-progress.ts`
  (`status`).
- `src/components/exercise/exercise-top-bar.tsx` (`OfflinePill`).
- `src/components/kit/letter-bar.tsx`, `src/components/exercise/check-bar.tsx`.

## Steps

1. Letters. → verify: tests for six buttons in the order õ ä ö ü š ž,
   each inserting its letter at the caret; a screenshot at 375 × 812 of a
   gap fill with the bar on one line.

2. The line. A shared component with the decided words and a "Log in"
   link, shown on home and in a session when `status.state === "halted"`.
   → verify: unit tests: halted shows it, idle/syncing/retrying don't;
   the link goes to `/save?mode=login`.

3. End to end. → verify: an e2e test that answers a card, makes
   `POST /api/events` answer 401 (route interception), and sees the line
   in the session and on home; `bash scripts/e2e.sh` green.

## Commits

1. `feat(ui): š and ž on the letter bar`
2. `feat(ui): a line when progress stops saving`

## Done when

Every verify above holds, `pnpm typecheck`, `pnpm lint` and `pnpm knip`
are clean, screenshots (gap fill with the bar, home and a session with the
line, light and dark, 375 × 812) are in
`.claude/review-assets/69-letters-and-sync-line/`, and the head commit
carries `local-gate`.

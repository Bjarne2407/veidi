# 60 summary-not-earned

Wave 14 · depends on 51 (it owns `session-summary.tsx`) · lane `ui` · branch `pr/60-summary-not-earned` · coder `sonnet`

## Goal

Plan 49's summary contradicts itself when today's petal is not earned
yet: the hero says "Homseni! Until tomorrow. That's today done." above
"2 more minutes for today's petal.", and a learner whose first session
ends under 3 minutes reads "0-day streak". Bjarne decided both
(blocked.md, "49 petal-and-time" 21:00 C and 21:30 B, 2026-10-04):

- With `petal.kind === "none"` the hero keeps "Homseni!" and "Until
  tomorrow." and drops "That's today done." With `now` and `earlier`
  it stays as it is.
- When the streak count is 0, the "-day streak" line is not rendered;
  the flower and the petal note stay.

No other copy, layout or state changes.

## Owns

- `src/components/summary/session-summary.tsx` and
  `src/components/summary/session-summary.test.tsx`.
- `src/components/summary/summary-streak.tsx` and a new
  `src/components/summary/summary-streak.test.tsx` if the tests read
  better there.

Off limits: everything else, including the flight tests
(`session-summary-flight.test.tsx`) and `src/app/**`.

## Read first

- `src/components/summary/session-summary.tsx`, `summary-streak.tsx`,
  `session-summary.test.tsx`.
- `docs/plans/blocked.md` (main checkout), the two "49 petal-and-time"
  entries from 2026-10-03 21:00 and 21:30.
- `.claude/rules/ui.md`, `.claude/rules/tests.md`.

## Steps

1. Hero. In the not-earned state the hero's second line reads "Until
   tomorrow." only → verify: a test renders `petal: { kind: "none",
   minutesLeft: 2 }` and finds "Until tomorrow." without "That's today
   done."; tests for `now` and `earlier` still find the full line;
   `pnpm test src/components/summary` passes.

2. Streak line at 0. `SummaryStreak` leaves out the bold count line when
   the shown day count is 0 (the flight's "before" count included: a
   first-ever petal still counts up from 0 during the flight, so the
   line stays while `flight` is set) → verify: a test with
   `streakDays: 0` and `petal: none` has no "-day streak" text and still
   shows "2 more minutes for today's petal."; a test with `streakDays: 1`
   shows "1-day streak"; the flight tests are unchanged and pass;
   `pnpm typecheck`, `pnpm lint`, `pnpm test` pass.

3. Screenshots of the summary in the not-earned state at 375 and 1280
   (`.claude/review-assets/60-summary-not-earned/`) → verify: both files
   exist and show neither line.

## Done when

Every verify above holds and the head commit carries `local-gate`.

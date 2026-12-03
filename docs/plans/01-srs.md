# 01 srs

Wave 1 · depends on 00 · lane `domain` · branch `pr/01-srs` · coder `opus`

## Goal

`src/domain/srs.ts` wraps ts-fsrs (FSRS-6) behind the interface frozen in
00, so nothing else sees library types. Behaviour matches the old
`fsrs.mjs` except where ts-fsrs differs by design, and every difference is
written down.

## Owns

`src/domain/srs.ts`, `src/domain/days.ts`, `src/domain/srs.test.ts`,
`src/domain/days.test.ts`, `src/domain/__fixtures__/review-log.json`,
`src/domain/__fixtures__/old-fsrs.mjs`.

## Read first

- `docs/architecture.md`, the FSRS bullet.
- Old app (read only): `learn-estonian/app/fsrs.mjs` (the old app, not in this repo),
  `model.mjs` lines 1–24 (day keys, 4 am rollover).
- `src/contracts/progress.ts` (`CardState`), `src/domain/srs.ts` stub.

## Steps

1. Port `dayKey`, `daysBetween`, `addDaysKey` with the 4 am rollover into
   `days.ts` → verify: tests for 01:30 counting as the previous day, month
   and year edges, DST change in Europe/Tallinn.
2. Copy the old `fsrs.mjs` as a test fixture and the 127-entry log from the
   old `progress.json` (`log` field, answers only) as `review-log.json` →
   verify: fixture test loads both.
3. Implement the wrapper: `review(card, rating, now, seed)`,
   `retrievability(card, now)`, `newCard()`. Settings: retention 0.9,
   learning steps 1 and 10 min, relearning 10 min, old `W` as weights →
   verify: unit tests per state transition (learning, review, relearning,
   same-day review).
4. Deterministic fuzz: seed ts-fsrs's fuzz from the event id, so replay is
   identical → verify: same card, rating, time and seed twice gives equal
   output; different seeds can differ.
5. Parity test: replay `review-log.json` through old `fsrs.mjs` (fuzz off,
   `elapsedDays = daysBetween`) and through the wrapper (fuzz off) →
   verify: S, D and interval equal within 1e-6. Where they differ, the
   test pins the difference and a comment names the cause (expected: the
   calendar-day rule for elapsed days).
6. If ts-fsrs can't take a calendar-day elapsed function, decide inside the
   wrapper and document in the file header → verify: parity test green.

## Commits

`feat(domain): day keys with 4 am rollover` · `test(domain): old fsrs
fixture and review log` · `feat(domain): ts-fsrs wrapper` ·
`feat(domain): deterministic fuzz from event id` · `test(domain): parity
with the old scheduler`.

## Done when

- Coverage on `srs.ts` and `days.ts` ≥ 90% lines and branches.
- Parity test green, differences listed in the PR body with numbers.
- Nothing outside `srs.ts` imports `ts-fsrs` (lint boundary).

## Escalate if

The parity differences exceed one day on any interval for reasons other
than the calendar-day rule.

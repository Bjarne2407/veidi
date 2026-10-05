# 64 whole-phrase-to-graduate

Wave 17 · depends on nothing · lane `domain` · branch `pr/64-whole-phrase-to-graduate` · coder `opus`

## Goal

Bjarne's decision of 2026-10-05 (P15 as amended 2026-10-05): a new card
leaves learning only after a correct whole-phrase answer.

Today a new phrase is built from tiles (Good, learning step 1, back in 10
minutes), then asked as a gap fill, and a right gap fill graduates it to
review, 2 to 3 days out. The learner never typed the whole phrase, so cards
go to long intervals before they can be produced.

The fix is in the planner only: a learning card on its last learning step
(step 1) in typing mode is asked the whole phrase (`produce`), never the gap
fill or dictation. Everything else stays:

- Ratings (`ratingFor`) and the scheduler (`srs.ts`) are unchanged. The
  graduating Good can now only come from `produce`, because a tile answer
  on step 1 only happens after a fallback, where it is Hard (P6) and keeps
  the card on step 1, and a typo is Hard too.
- Learning step 0 in typing mode (after an Again) still fills the gap if
  the item has one.
- Relearning cards (lapsed reviews) and review cards are unchanged.
- Tiles ↔ typing (P6) is unchanged.

Cards already in review keep their schedule; the log is append-only and
ratings are stored on the events.

Not part of this plan: a gap-fill stage between tiles and the whole phrase
(option A, declined 2026-10-05), relearning, ratings, the scheduler, any
copy or UI.

## Owns

- `src/domain/planner.ts` (`modeFor` and its comment) and
  `src/domain/planner*.test.ts`.
- `src/app/session/first-session.content.test.ts`, only if it encodes the
  old learning-card mode.
- `e2e/session.ts` and `e2e/*.test.ts`, only if a run assumes a gap fill on
  step 1.
- `scripts/simulate-learner.ts` and `scripts/simulate-learner*.test.ts`,
  only if they mirror the planner's mode choice.

Off limits: `src/contracts/**`, `src/domain/srs.ts`, `src/domain/grading.ts`,
`src/domain/reducer.ts`, `content/**`, everything else.

## Read first

- `docs/decisions.md` P6 and P15 (amended 2026-10-05).
- `src/domain/planner.ts` (`modeFor`), `src/domain/grading.ts` (`ratingFor`),
  `src/domain/reducer.ts` (`nextInput`), `src/domain/srs.test.ts` ("Hard on
  step 1 stays there").
- `.claude/rules/domain.md`, `.claude/rules/tests.md`.

## Steps

1. The rule. In `modeFor`, a learning card (`state === "learning"`) on
   `step === 1` in typing mode returns `produce`; step 0 keeps today's gap
   fill or whole phrase; relearning keeps today's. Update the comment above
   `modeFor`. → verify: planner tests for a learning card with a cloze item
   on step 0 (cloze), on step 1 (produce), on step 1 with listening off
   (produce), a relearning card with a cloze item (cloze), and a card on
   tiles on step 1 (tiles); `pnpm test src/domain` passes.

2. The whole flow. A reducer-plus-planner test that walks a new card with
   a cloze item: tiles right → step 1, next mode produce; a right produce →
   review; on a second card, a typo on produce stays learning step 1 and
   is asked produce again; two wrong produce answers → back to tiles, the
   tile answer (Hard) keeps it learning and the next typed mode is
   produce. → verify: the test passes, and fails with step 1 left out
   of `modeFor`.

3. Callers. Fix any test, e2e helper or simulation that assumed a gap fill
   on learning step 1 (`first-session.content.test.ts`, `e2e/session.ts`,
   `scripts/simulate-learner.ts`). → verify: `pnpm test`, `bash
   scripts/e2e.sh` and `pnpm tsx scripts/simulate-learner.ts --summary`
   before and after in the PR body, with any change explained.

## Done when

Every verify above holds, `pnpm typecheck`, `pnpm lint` and `pnpm knip`
are clean, and the head commit carries `local-gate`.

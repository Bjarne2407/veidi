# 22 learning-pace

Wave 6 · depends on nothing · lane `domain` · branch `pr/22-learning-pace` · coder `opus`

## Goal

Sessions feel like learning, not a stream of new lessons. Bjarne's first
local run (2026-10-01) got lesson after lesson because the ported
estimate assumes an item-by-item intro, while Veidi's is one screen.
Four planner and tile changes, all decided (P4, P15, standards.md
"Product rules"; blocked.md "09 sound drill placement").

## Owns

`src/domain/planner.ts`, `src/domain/planner*.test.ts`,
`src/app/session/card-model.ts` and its tests, the tile tray in
`src/components/exercise/**` only where distractors need it (the tile
components, not the screens).

## Read first

- `docs/decisions.md` P4, P6, P15; `docs/standards.md` "Product rules".
- `src/domain/planner.ts` (`planNext`, `lessonThatFits`, `modeFor`,
  `planExtra`), `src/app/session/card-model.ts` (`tileWords`).
- The diagnosis replay: an event dump of a guest who got u01-1, u01-2 and
  u01-3 in 3.6 minutes is easy to rebuild as a fixture (13 + 12 tile
  answers, Good, 2–4 s each).

## Steps

1. One new lesson per timed session: once `session.lessons.length ≥ 1`,
   `planNext` offers another lesson only when it would otherwise return
   no activity. Open sessions (`budgetMs === Infinity`) and a "keep
   going" round (a fresh session) are unaffected → verify: a test
   replaying the fixture above shows u01-1 → its sound drill (step 2;
   until step 2 lands, the test expects learn-ahead there) → the lesson's
   cards again (learn-ahead) → extras, and no second lesson inside 10
   minutes; a second test shows an open session and a fresh "keep going"
   round still get the next lesson.
2. Sound drill right after the lesson's sound note: when a lesson with a
   sound note has just been introduced, the next activity is a sound
   drill on that note's tag (existing `soundDrillFor`); leftover drills
   stay as now → verify: planner test.
3. Typed-mode rotation (P15): learning cards keep the gap fill when the
   item has one; review cards pick gap fill ~40%, the whole phrase ~35%,
   dictation ~25%, deterministically from card id and review count (no
   randomness, no clock). Keep `DICTATE_SHARE`-style named constants →
   verify: a test over 1,000 synthetic review cards lands within ±5 points
   of each share; the same card and review count always gives the same
   mode.
4. Distractor tiles (P15): `tileWords` returns the answer's words plus 2–3
   distractors taken from other items' `et` in the same lesson (seeded by
   the item id, never a word that also occurs in the answer, compared
   case- and punctuation-insensitively). A single-word answer gets 3. The
   tile tray leaves unused tiles in the tray and the answer check is
   unchanged → verify: unit tests for 1-, 2- and 5-word answers; a
   component test that a correct build with distractors left over is
   right.

## Done when

- Replaying the 2026-10-01 fixture gives one lesson per timed session.
- Every "verify" above shows output in the PR body.
- `pnpm test:cov` keeps the domain floor.

## Commits

`feat(domain): one new lesson per timed session` · `feat(domain): sound
drill after the lesson's sound note` · `feat(domain): rotate typed modes
on review` · `feat(ui): distractor tiles`.

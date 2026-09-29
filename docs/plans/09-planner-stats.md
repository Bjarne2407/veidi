# 09 planner-stats

Wave 3 · depends on 05 · lane `domain` · branch `pr/09-planner-stats` · coder `opus`

## Goal

Port the statistics and the session planner from `model.mjs` unchanged in
behaviour, with one change: the daily capacity floor drops from 10 to 5
minutes. Add the word-tiles-before-typing rule.

## Owns

`src/domain/stats.ts`, `src/domain/planner.ts`, their tests.

## Read first

- `docs/decisions.md` (Adaptation, Session length) and Milestones (beta
  session flow).
- Old `model.mjs` lines 163–336.
- `src/contracts/activity.ts`, `progress.ts`; `src/domain/reducer.ts`.

## Steps

1. Stats: `secPerReview`, `dueForecast`, `dailyCapacity` (floor 5 min),
   `unitStatus`, `lessonStatus` (70% unit gate, load check), `tagStats`,
   `weakest`, `leeches`, `coverage`, `streak`, `runway` → verify: tests per
   function, including the gate at exactly 70%.
2. Session: `newSession(now, minutes)` with 5/10/15/open → verify: test.
3. `planNext`: learning due first, reviews vs lesson with the 50% share
   rule, learn-ahead 20 min, then `planExtra` (dialogue, weak spots, sound
   drill every 6th) → verify: scenario tests ported one-to-one from the
   old branches.
4. Mode choice: a card whose `inputMode` is `tiles` (set by the reducer,
   rule in `docs/standards.md`) gets `tiles`; otherwise cloze and dictate
   as before, deterministic hash per session and card → verify: tests
   that a fresh card and a fallen-back card are tiles, a settled one is
   produce or dictate.
5. Golden test: a scripted 10-minute session against fixture content and
   a fixed clock produces a stable activity sequence (snapshot) → verify:
   snapshot committed and reviewed in the PR body.

## Commits

`feat(domain): progress statistics` · `feat(domain): session budget` ·
`feat(domain): planner` · `feat(domain): word tiles before typing` ·
`test(domain): golden session`.

## Done when

- Coverage ≥ 90% on both files.
- The PR body lists every behaviour difference from `model.mjs` (only the
  5-minute floor and tiles mode are allowed).


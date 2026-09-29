# 05 progress-reducer

Wave 2 · depends on 01 · lane `domain` · branch `pr/05-progress-reducer` · coder `opus`

## Goal

`apply(state, event, content)` replays the event log into `ProgressState`.
It replaces the old `record*` functions. Grading lives here too, because
the session creates answer events from it.

## Owns

`src/domain/reducer.ts`, `src/domain/grading.ts`, their tests,
`src/domain/__fixtures__/events-*.json`.

## Read first

- `docs/architecture.md` (event log, stable IDs, removed items).
- Old `model.mjs` lines 39–161 (progress, grading, recording).
- `src/contracts/events.ts`, `progress.ts`, `content.ts`; `src/domain/srs.ts`.

## Steps

1. Grading: `norm`, Levenshtein, `answersFor`, `grade` (ok / almost /
   wrong with the old slack rules, strict items, cloze alternatives),
   `ratingFor` (wrong→Again, almost→Hard, ok→Good, fast produce→Easy;
   tiles: correct→Good while new, Hard after a fallback) → verify: table
   tests ported from the old behaviour, incl. `kohv/kohvi` cloze
   strictness and NFC input.
2. `emptyState()` and `apply` for `lesson` events (introduce cards,
   mark lesson day) → verify: test.
3. `apply` for `answer` events: uses the stored rating (never re-grades),
   updates the tiles ↔ typing state per `docs/standards.md` (2 correct
   tiles → typing, 2 wrong typed in a row → tiles, 1 correct tile after a
   fallback → typing; typos neither count nor reset),
   calls `srs.review` with the event id as fuzz seed, updates reps,
   lapses, tag accuracy (alpha 0.15), mode tag, day counters, speed window
   of 50 → verify: tests per branch, including lapses only counted from
   review state, and a table test walking one card through tiles →
   typing → fallback → typing.
4. `sound`, `dialogue`, `time` events → verify: tests.
5. Removed items: events whose `ref` is missing or `removed` in content are
   skipped → verify: test with a removed item.
6. `replay(events, content)`: sorts by `(at, id)`, folds `apply` →
   verify: property test that replaying the same events twice, and in
   shuffled input order, gives deep-equal state; 3,000 generated events
   replay in under 50 ms.

## Commits

`feat(domain): answer grading` · `feat(domain): reducer for lessons` ·
`feat(domain): reducer for answers` · `feat(domain): reducer for sound,
dialogue, time` · `feat(domain): skip removed items` · `feat(domain):
deterministic replay`.

## Done when

- Coverage ≥ 90% lines and branches on both files.
- No `Date.now()` or `Math.random()` anywhere in `src/domain` (lint rule
  from 00 catches it).

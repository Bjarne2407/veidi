# 49 petal-and-time

Wave 11 · depends on 48 and 46 (both merged) · lane `domain + ui` · branch `pr/49-petal-and-time` · coder `sonnet`

## Goal

Three things in Bjarne's log of 2026-10-02 that make the reward and the
numbers wrong:

- The summary shows one petal fewer and lets it bloom on every session,
  also the third of a day (`SummaryStreak` takes one off whenever a
  flight runs). The count goes 0 → 1 again each time.
- A day counts for the streak with any practice time at all
  (`practiceMs > 0`), one millisecond is enough.
- Practice time counts an idle tab: two `time` events of that day are
  654 s and 1,466 s. `flushTime` logs the whole gap between two moves.

Decided by Bjarne on 2026-10-02 (P5 as amended that day):

- A day earns its petal, and counts for the streak, from 3 minutes of
  practice added up over the day. Two short sessions can earn it
  together.
- The petal blooms once: in the session that takes the day over the 3
  minutes. A later session that day shows the flower with the petal
  already there, no flight, no bloom, no count pop. A session that ends
  under the 3 minutes shows the flower without today's petal.
- A pause counts as practice only up to a cap: 60 s on a card, 3
  minutes on a lesson intro, a dialogue or a sound drill, which take
  longer by nature.
- Copy, all of it. Earned now or earlier today, unchanged: "Today's
  petal. {n} more for a full week." and "Täis nädal! A whole week, a
  whole flower." Before the flight lands, unchanged: "Here comes
  today's petal." Not earned yet, new: "{n} more minutes for today's
  petal." with "1 more minute" for one, where n is the rest to 3
  minutes, rounded up. Anything else is missing copy: `/escalate`.

Not part of this plan: the session budget (a timed session still ends by
the clock, also when the tab was idle), the flower meter in the top bar,
`dailyCapacity` and the lesson floor (they keep reading `practiceMs`,
which is now the capped time), an answer's own `ms`, any contract.

Events already stored keep their idle time; the cap holds from this
plan on. Say so in the PR body with the count of `time` events over the
cap in the e2e seed, if any.

## Owns

- `src/domain/stats.ts` (only `streak` and the new petal rule) and
  `src/domain/stats.test.ts`.
- `src/app/_learner/home-stats.ts` and its test.
- `src/app/progress/progress-view.ts` and its test (only `weekPetals` and
  `longestStreak`; `practised` keeps returning a day's ms for `weekMs`).
- `src/client/session-controller.ts` and its tests.
- `src/app/session/session-summary-screen.tsx` and its tests,
  `src/app/session/session-summary-flow.test.tsx`,
  `src/app/session/session-flight.test.tsx`.
- `src/components/summary/session-summary.tsx`,
  `src/components/summary/summary-streak.tsx` and their tests.
- The admin's streak query and its tests, step 2: in
  `src/server/admin/users.ts` today; plan 46 rewrites it, so this plan
  starts after 46 and changes the query where 46 left it.

## Read first

- `docs/decisions.md` P5, A15; `docs/design/spec.md` "Flower session
  meter" and the summary rows.
- `src/domain/stats.ts` (`streak`), `src/domain/days.ts`,
  `src/app/_learner/home-stats.ts`, `src/app/progress/progress-view.ts`.
- `src/client/session-controller.ts` (the header comment on time
  slices, `flushTime`, `advance`, `end`).
- `src/app/session/session-summary-screen.tsx`, `session-end.tsx`,
  `src/components/summary/*.tsx`, `use-bud-flight.ts`.
- `src/server/admin/users.ts`, the day and streak SQL as plan 46 left it.
- `.claude/rules/domain.md`, `.claude/rules/ui.md`.

## Steps

1. The petal rule in the domain. `stats.ts` exports `PETAL_MS` (3
   minutes) and `hasPetal(day)`: true from `PETAL_MS` of `practiceMs`.
   `streak` counts days with a petal; today without one yet does not
   break it, as before → verify: stats tests for a day at 2 min 59 s (no
   petal, streak unbroken while it is today, broken once it is
   yesterday), at exactly 3 min, and two sessions of 2 min on one day.

2. Everything that counts days uses it. `petalsThisWeek`, `weekPetals`
   and `longestStreak` call `hasPetal`. The admin's streak query sums a
   day's `time` events and counts the day from 180,000 ms → verify:
   their tests with a 1-minute day, a day of 179,999 ms and one of
   exactly 180,000 ms, the same edge as `hasPetal`;
   `grep -rn "practiceMs" src --include=*.ts --include=*.tsx | grep -v
   test` lists no other place that decides a petal or a streak (the
   capacity and the lesson floor stay, name them in the PR body).

3. The idle cap. `flushTime` logs the slice capped by the kind of the
   activity it closes: `CARD_SLICE_CAP_MS` 60,000 for a card,
   `LONG_SLICE_CAP_MS` 180,000 for a lesson, a dialogue or a sound
   drill. The slice still ends at the move, so slices never overlap; the
   header comment says that their sum is now the practised time, not the
   elapsed time → verify: controller tests with a fake clock: a card
   answered after 24 minutes logs 60,000; a lesson intro left open for
   11 minutes logs 180,000; a 20-second card logs 20,000; `end()` after
   an idle hour logs the cap; a dialogue and a sound drill left open
   past 3 minutes log 180,000 and one of 2 minutes logs 120,000.

4. The summary knows whether the petal is new. `SessionSummaryScreen`
   works out three states from the progress at the end and this
   session's own `time` events on today's day key: earned in this
   session (no petal before, one now), earned earlier, not earned.
   `SessionSummary` and `SummaryStreak` take that state instead of
   guessing from the flight:
   - earned now: as today (flight, bloom, pop, chord);
   - earned earlier: the flower with today's petal, the day count, no
     flight, no bloom, no pop, no chord;
   - not earned: the flower and the count without today, the new note.
   `SessionSummary` no longer clamps the petals to at least 1 → verify:
   component tests for the three states (which petal carries
   `data-bloom`, the count, the note, whether `BudFlyer` renders);
   `session-summary-flow.test.tsx`: a second round after "keep going"
   on a day that already has its petal shows no flight and no
   `data-bloom`; a first session that ends after 1 minute shows "2 more
   minutes for today's petal.", after 30 s "3 more minutes", after 2 min
   30 s "1 more minute for today's petal."; two sessions of 2 minutes on
   one day: the first shows "1 more minute for today's petal.", the
   second blooms the petal.

## Done when

- A second and third session on one day never bloom a petal or pop the
  count (step 4).
- A day under 3 minutes has no petal on home, on progress, in the
  summary and in the admin's streak (steps 1, 2).
- An idle tab adds at most the cap to the day (step 3).
- `pnpm test:cov` keeps the domain floor.
- `git diff --stat origin/main...HEAD -- . ':!docs/plans'` lists only
  files under "Owns".
- The local gate is green on the pushed head and the four-lens review
  (design included, it changes the summary) has no blocking findings.

## Commits

1. `feat(domain): a day earns its petal from 3 minutes of practice`
2. `feat(app): home, progress and the admin count petal days`
3. `fix(client): an idle tab adds at most a capped slice of practice`
4. `fix(ui): today's petal blooms once a day`

PR title: `fix(ui): today's petal blooms once, from 3 minutes of practice`.

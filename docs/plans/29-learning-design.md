# 29 learning-design

Wave 6 · depends on nothing (its UI part after 27) · lane `domain` · branch `pr/29-learning-design` · coder `opus` (planner), `general-purpose` Opus (research steps, they need web search)

## Goal

A deep check, asked by Bjarne on 2026-10-01, of two things:

1. Is our vocabulary and unit design the easiest and most efficient way
   to learn the basics of Estonian (and of a new language in general)?
   Research and a report only; content changes are for Bjarne.
2. Does a learner who has used Veidi for weeks still get new lessons on
   10 minutes a day, or does the review backlog crowd them out? Simulate
   it. If new lessons starve, build the fix the research recommends
   (Bjarne authorized building it tonight, 2026-10-01).

## Owns

`docs/audits/2026-10-01-learning-design.md` (the report),
`scripts/simulate-learner.ts` (the simulation, pure, uses `src/domain`),
its test `scripts/simulate-learner.test.ts`, and the script's entry line in `knip.json` (`"scripts/simulate-learner.ts"` in
`entry`, nothing else in that file),
`src/domain/planner.ts` and `src/domain/planner*.test.ts`,
`src/domain/stats.ts` (`lessonStatus` and `dailyCapacity` only) and
`src/domain/stats*.test.ts`, and the P4 row
in `docs/decisions.md` if the planner changes. UI for a choice on home
(`src/components/home/**`, `src/app/_learner/home-screen.tsx`) only after
27 has merged; until then a UI part is an `/escalate`, not an edit.

## Read first

- `docs/product.md`, `docs/content.md`, `docs/decisions.md` P4, P5, P6,
  P15 and the C-rows; `docs/plans/C-content.md` (how the units were
  designed); `content/pipeline/` (curriculum map, validation).
- `src/domain/planner.ts`, `src/domain/srs.ts`, `src/domain/stats.ts`.

## Steps

1. Research (general-purpose, web): evidence on beginner course design
   (word frequency and coverage, CEFR A1 scope, chunks and phrases vs
   single words, grammar order for Estonian, cognates, spacing and
   retrieval practice, new-vs-review balance and review caps in SRS apps
   such as Anki, Duolingo, Memrise, Clozemaster), with sources →
   verify: every claim in the report's research section has a URL.
2. Unit check: our 12 units against the research and the EKI A1 lists
   (counts only; the lists are gitignored, read them from the main checkout's `content/_internal/eki-a1.tsv` and `eki-a2.tsv` by absolute path, never copy them, L7): order,
   load per lesson, frequency coverage, grammar sequence, recycling
   across units. Findings ranked, each with the unit and item ids. No
   content edits → verify: the report has a section per unit.
3. Backlog simulation: `scripts/simulate-learner.ts` replays synthetic
   learners for 12 weeks through the real reducer, planner and SRS.
   Profiles are accuracy (70/85/95%) × seconds per answer (fast 5 s,
   typical 9 s, slow 15 s) × schedule (10 minutes every day, and with
   gaps: 2 days off every week). Each answer event carries `data.ms` =
   the profile's seconds × 1000 and its `at` advances by the same amount
   (`secPerReview` reads `recentAnswerMs`, filled from `data.ms`), and
   each session logs `time` events (`ref: "session"`, `data.ms` =
   elapsed) the way `src/client/session-controller.ts` does, so
   `practiceMs` and `dailyCapacity` see real minutes. Activities that
   aren't answers advance `at` by fixed, printed durations: a lesson
   intro by `LESSON_BASE_MS + items × LESSON_ITEM_MS` (the non-answer
   part of `estimateLessonMs`), a sound pick and a dialogue question by
   the profile's seconds per answer. Each accuracy draw maps to a fixed,
   printed grade: a hit is `ok`, rated as `ratingFor` rates it but never
   Easy (Good, or Hard for a tile answer after a fallback, P6); a miss
   is `wrong`, rated Again; tiles or typing follow the reducer's
   `inputMode`. Fixed inputs: every
   session starts at 19:00 local with `offsetMin` 180 (Tallinn summer
   time), so the 4 am day key never moves; accuracy draws use a seeded
   PRNG in the script (a fixed seed, printed); `src/domain` stays pure.
   It prints the inputs, then per profile and day: due cards, reviews
   done, new lessons started, and per profile the longest run of days
   without a new lesson while lessons remain. The gap counter is its own
   exported function with a test in `scripts/simulate-learner.test.ts`
   → verify: it runs with `pnpm tsx scripts/simulate-learner.ts`,
   deterministic (same output twice, compare with `diff`); the output
   shows per profile on one day `secPerReview` at 5, 9 and 15 s and a
   `dailyCapacity` that reflects 10 minutes, not the 5-minute floor; a
   behavior-named test of the gap function on hand-built day lists (7
   days without a lesson is not starved, 8 is, a day with no due cards
   still counts, days after the course's final lesson was started (no
   lessons remain) don't count, and a run that reaches the last simulated
   day while lessons remain counts); a day with a new lesson shows fewer
   reviews done than the same profile's day without one;
   inputs and numbers in the report.
4. Decide from steps 1–3. New lessons starve when any profile that
   practises every day goes more than 7 days in a row without a new
   lesson while lessons remain (the bar for this plan; the report also
   prints every profile's longest gap so Bjarne can judge a stricter
   one). If any profile starves, compare the options (review cap per session, a
   guaranteed new lesson every N days, load-based pacing, "Review only" /
   "New lesson" choice on home) and pick the one the evidence supports,
   preferring a planner-only fix. A rule that changes whether a lesson
   may start lives in `lessonStatus` (`src/domain/stats.ts`), which the
   planner and home's `hasNewLesson` both read, so home and the session
   agree → verify: the report's decision section
   names the option and why.
5. Build it if step 4 says so: planner change with a test named for the
   rule that fails on the pre-fix planner (show the failing run) and
   passes after, the simulation rerun showing 0 starved profiles, P4's row in `docs/decisions.md`
   updated ("…unless the backlog would starve new lessons: <rule>,
   Bjarne 2026-10-01"). A home UI choice only after 27 merges, with plain
   labels listed in the PR body for Bjarne to reword; a contract change
   is an `/escalate` → verify: the rule's test red before and green
   after, the rerun with 0 starved profiles,
   `bash scripts/ci-local.sh` green.

## Done when

- The report has research with sources, the unit check, the simulation
  numbers before and after, and the decision.
- If the backlog starves new lessons, the fix is in and the simulation
  shows it; otherwise the report says why no change is needed.
- CI green; the four-lens review has no blocking findings.

## Commits

`docs(domain): learning design research and unit check` ·
`test(domain): learner backlog simulation` · `feat(domain): <the fix>`
(if any).

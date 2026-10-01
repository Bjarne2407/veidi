# 29 learning-design

Wave 6 · depends on nothing (its UI part after 27) · lane `domain` · branch `pr/29-learning-design` · coder `opus` (planner), `general-purpose` Opus (research steps, they need web search)

## Goal

A deep check, asked by Bjarne on 2026-10-02, of two things:

1. Is our vocabulary and unit design the easiest and most efficient way
   to learn the basics of Estonian (and of a new language in general)?
   Research and a report only; content changes are for Bjarne.
2. Does a learner who has used Veidi for weeks still get new lessons on
   10 minutes a day, or does the review backlog crowd them out? Simulate
   it. If new lessons starve, build the fix the research recommends
   (Bjarne authorized building it tonight, 2026-10-02).

## Owns

`docs/audits/2026-10-02-learning-design.md` (the report),
`scripts/simulate-learner.ts` (the simulation, pure, uses `src/domain`)
and its entry line in `knip.json` (`"scripts/simulate-learner.ts"` in
`entry`, nothing else in that file),
`src/domain/planner.ts` and `src/domain/planner*.test.ts`, and the P4 row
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
   learners (accuracy 70/85/95%, 10 minutes a day, every day and with
   gaps) for 12 weeks through the real planner and SRS, and prints per
   day: due cards, reviews done, new lessons started → verify: it runs
   with `pnpm tsx scripts/simulate-learner.ts`, deterministic (same output
   twice), numbers in the report.
4. Decide from steps 1–3: if new lessons stop or slow below the course's
   intended pace, compare the options (review cap per session, a
   guaranteed new lesson every N days, load-based pacing, "Review only" /
   "New lesson" choice on home) and pick the one the evidence supports,
   preferring a planner-only fix → verify: the report's decision section
   names the option and why.
5. Build it if step 4 says so: planner change with tests, the simulation
   rerun showing new lessons keep coming, P4's row in `docs/decisions.md`
   updated ("…unless the backlog would starve new lessons: <rule>,
   Bjarne 2026-10-02"). A home UI choice only after 27 merges, with plain
   labels listed in the PR body for Bjarne to reword; a contract change
   is an `/escalate` → verify: planner tests, the rerun numbers,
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

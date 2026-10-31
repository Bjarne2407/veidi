# 68 grading-forms

Wave 19 · depends on 65 · lane `domain` · branch `pr/68-grading-forms` · coder `opus`

## Goal

Bjarne's decisions of 2026-10-31 (P20, blocked.md "review-2026-10-31" D2
and D3): two kinds of right answers stop being graded as mistakes.

1. **Short and long pronoun forms are equal.** Today 55 of 56 phrases
   that start with a personal pronoun accept only the form in `item.et`,
   so "Mina olen sakslane." is "almost" (Hard, half credit in a unit
   test), and in a gap fill "Ta" for `Tema` (c02-1-05), "Me" for `Meie`
   (c02-3-03), "su" for `sinu` (u06-2-06) and "mu" for `minu` (c08-3-07)
   are wrong (Again, a lapse). From now on these pairs count as the same
   word, in every mode and in unit tests:
   ma/mina, sa/sina, ta/tema, me/meie, te/teie, nad/nemad, mu/minu,
   su/sinu.
   Other case forms (mind, mul, sul…) are not part of this.
2. **A miss only in the accents is "almost" in every mode.** An answer
   that equals the target once õ→o, ä→a, ö→o, ü→u, š→s, ž→z are folded
   (on both sides) is "almost", never "wrong", also in a short gap fill
   where cloze is strict today ("paevast" for "päevast"). The marked
   letters the result sheet already shows for "almost" are the hint; no
   new copy.

Unchanged: the typo rating (a typo stays Hard, D1), the Levenshtein slack
for other typos, `strict` items (still no slack at all, so a strict item
gets neither rule 2 nor typo slack; rule 1 still applies, since ta/te
stay distinct), ratings, the scheduler, the planner, content.

## Owns

- `src/domain/grading.ts` and `src/domain/grading*.test.ts` (a new
  `grading-forms.test.ts` is fine).
- `src/domain/unit-test.ts` tests only if a fixture encodes the old
  grading.
- `scripts/simulate-learner*.ts` only if it mirrors grading.
- Off limits: `src/contracts/**`, `content/**`, `src/components/**`,
  everything else.

## Read first

- `docs/decisions.md` P6, P15, P19 and P20.
- `src/domain/grading.ts`, `src/domain/grading.test.ts`.
- `src/components/exercise/answer-result-sheet.tsx` (read only: how
  "almost" marks letters, to check it marks the right ones for an
  accent-only miss).
- `.claude/rules/domain.md`, `.claude/rules/tests.md`.

## Steps

1. Pronoun forms. Before the distance, map each word of the answer and of
   every accepted answer to one form per pair (a word-level map, after
   `norm`). → verify: tests for "Mina olen sakslane." and "Ma olen
   sakslane." both `ok` against either form in `produce`; cloze "Ta" for
   `Tema`, "meie" for `Me`, "su" for `sinu`, "mu" for `minu` `ok`; "te"
   for `ta` still `wrong` on a strict item; "mind" for `mu` still
   `wrong`.

2. Accent-only misses. If the folded answer equals a folded target and
   the item isn't strict, the result is at least "almost". → verify:
   tests: cloze "paevast" for `päevast` → `almost` (was `wrong`);
   produce "tanan" → `almost` (unchanged); produce with three accent
   misses → `almost`; a strict item with an accent miss → `wrong`; an
   accent miss plus a wrong letter in a short gap → `wrong`.

3. Content sweep. Run every item's `et`, `alt` and `cloze` through the
   grader against its own other forms to find items where rule 1 makes
   two different accepted answers collide or makes a `strict` item
   ambiguous. → verify: the script output (a scratchpad script, not
   committed) in the PR body; any hit is an `/escalate`, not a content
   edit.

4. Callers. → verify: `pnpm test`, `pnpm test:int`, `bash scripts/e2e.sh`
   green; `pnpm exec tsx scripts/simulate-learner.ts --summary` before
   and after in the PR body (the simulator makes no typos, so no change
   is expected; explain any).

## Commits

1. `feat(domain): short and long pronoun forms grade the same`
2. `feat(domain): a miss only in the accents is almost, in every mode`

## Done when

Every verify above holds, `pnpm typecheck`, `pnpm lint`, `pnpm knip` and
`pnpm test:cov` (domain floor) are clean, and the head commit carries
`local-gate`.

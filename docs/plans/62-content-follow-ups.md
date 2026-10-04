# 62 content-follow-ups

Wave 16 · depends on 55 (merged) · lane `content` · branch `pr/62-content-follow-ups` · coder `opus`

## Goal

Bjarne's decisions of 2026-10-04 on the Erasmus units (blocked.md "55
unit-11 judgement findings", "55 unit-12 judgement findings", "55 unit-01
lesson 1 size"):

- Unit 11 dialogue (`u11-dialogue`), the decided option B: line 10
  becomes "Siis on kohv minu kingitus!", line 13 "Olgu. Näeme
  laupäeval!", line 4 "Laupäeval kell pool kaheksa on jõuluturul
  kontsert." with English to match, as the entry words them. Check each
  line index against the entry's quotes before editing (the entry counts
  lines as the validator did); the cards stay.
- Unit 12, lesson u12-3, option B: `c12-1-08` "Homme sõidame rongiga
  Tallinnasse." is replaced by "Homme sõidame rongiga Tartusse.", and
  `c12-3-16` "Siin on soe ja päike paistab." by "Siin on külm, aga ilus.",
  with the u12-3 shadow line 1 to match. Replaced items stay with
  `removed: true`; the new ones get new ids (plan 55's rule).
- Lesson u01-1 gets "Terviseks!" (Cheers! / Bless you!) as a new item:
  13 live, phrase groups 4, 3, 3, 3. The lesson-1 tests that encode the
  old size follow.

## Owns

- `content/unit-01.json`, `content/unit-11.json`, `content/unit-12.json`,
  `content/ids.lock.json`, `src/generated/content.ts`, `public/audio/**`,
  `content/pipeline/validation.md` (a 62 section).
- `e2e/lesson-intro.test.ts` (the group count and rows of lesson 1),
  `e2e/accounts.ts` (`playLessonOne`'s intro-screen limit), and any other
  test that counts lesson 1's live items or groups, each named in the PR
  body.

Off limits: `src/contracts/**`, `src/domain/**`, every other content unit.

## Read first

- `docs/plans/55-erasmus-content.md` (rules, replacement, 13 live items),
  `docs/plans/50-first-lesson.md` (lesson 1's groups),
  `.claude/skills/content-stage/SKILL.md` (fresh coder and validation
  sessions), `.claude/rules/content.md`.
- The three blocked.md entries above (main checkout).

## Steps

1. Unit 11 and unit 12 as above, one fresh coder session, then a fresh
   validation session (morphology, back-translation of the changed lines).
   → verify: `pnpm content:check`, `pnpm content:build` (new dialogue and
   item audio), `check.py` exits 0, `pnpm content:check --shape` no lesson
   above 13 live items, the validation section in validation.md.

2. "Terviseks!" in u01-1 with its audio and a short note if the unit's
   note style needs one; then the lesson-1 tests: `e2e/lesson-intro.test.ts`
   ("{n} of 4" and the rows of each group), `e2e/accounts.ts`
   (`playLessonOne` allows the fourth group screen), any derived test
   checked green. → verify: `--shape` shows u01-1 at 13; `bash scripts/e2e.sh
   e2e/lesson-intro.test.ts` and the accounts users pass; `pnpm test` passes.

## Done when

Every verify above holds, `bash scripts/ci-local.sh` is green, and the head
commit carries `local-gate`.

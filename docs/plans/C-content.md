# C content lane

Runs beside the app lane, one worktree and one fresh worker session per
stage, so validation never grades its own work (`docs/content.md`). Each stage is its own PR under `content/pipeline/` or
`content/`. The orchestrator starts a stage when the previous one merged.

## Rules for every stage

- Read `docs/content.md` (pipeline, copyright and the content rules for
  English speakers). They are binding.
- A stage reads only the previous stage's output file, plus the inputs its
  row lists. It never reads the reasoning of a later or earlier session.
- Every sentence, explanation and dialogue is written from scratch. No
  example sentence copied from a textbook, Keeleklikk or any other source.
- EKI lists stay in `content/_internal/` (gitignored). No list, no coverage
  number, no excerpt in any committed file.
- Old units in `~/Nordakademie/5-semester-tartu/learn-estonian/lessons/`
  are read-only input. Keep their item IDs where an item survives, so the
  ID lock stays meaningful.
- No references to Bjarne, German, Hamburg or Germany in committed
  content. `grep -ri "bjarne\|german\|saksa\|hamburg" content/` must find
  nothing unintended.

## C1 research · depends on 00 · `pr/C1-research` · coder `sonnet`

Output `content/pipeline/research.md`: grammar, vocabulary areas and
situations A1 and A2 require, each claim with a source (EKI, Harno exam
descriptions, Keeleklikk and textbook tables of contents, old units 1–7).
→ verify: a script counts claims without a source link and must print 0.

## C2 sequence · depends on C1 · `pr/C2-sequence` · coder `sonnet`

Input `research.md` only. Output `content/pipeline/sequence.md`: grammar
order with dependencies, which topics carry which grammar, for A1 and A2.
→ verify: every grammar point lists its prerequisites and none of them
comes later in the order (checked by a small script over a YAML block at
the end of the file).

## C3 curriculum map · depends on C2 · `pr/C3-curriculum` · coder `sonnet`

Input `sequence.md` and `src/contracts/content.ts`. Output
`content/pipeline/curriculum.md`: about 25 units, each with goal, topic,
grammar and vocabulary areas; units 1–12 are A1. Also finalise
`content/tags.json` (grammar `g:`, topic `t:`, sound `s:` tags).
→ verify: every grammar point from `sequence.md` lands in exactly one
unit; `pnpm content:check` passes on `tags.json`.

## C4, C5, C6 units · depend on C3 and 02 · `pr/C4-units-01-04`, `pr/C5-units-05-08`, `pr/C6-units-09-12` · coder `opus`

Input `curriculum.md`, the unit format, old units for 1–7. One fresh
session per unit inside the PR, one commit per unit
(`feat(content): unit NN <title>`). Each unit: 2–3 lessons, grammar note
from zero for English speakers, sound pairs, items with tags and lemmas,
cloze hints, a dialogue with questions, shadowing lines.
→ verify: `pnpm content:build` passes (validation, ID lock, audio for
every item); the grep above is clean.

## C7 validation · depends on C4, C5, C6 · `pr/C7-validation` · coder `opus`

Fresh sessions that never saw C3–C6's reasoning. Input: `curriculum.md`
and the unit JSON only. Output `content/pipeline/validation.md` with
findings per unit:

- Morphology: every Estonian word form through Vabamorf (EstNLTK, Python
  venv under `scripts/content/morph/`); unknown forms flagged.
- Sequencing: each phrase only uses grammar from its unit or earlier.
- Coverage of the EKI A1 list per unit (numbers stay in the gitignored
  `content/_internal/coverage.md`).
- English-speaker fit and the grep.
- Back-translation: a separate session translates the Estonian without
  seeing the English; mismatches flagged.
- No verbatim sentences from sources.

→ verify: `validation.md` has a section per unit. Findings do not get fixed
in C7. The orchestrator turns each unit with blocking findings into a fix
PR (`fix(content): unit NN …`) in a fresh session, then reruns C7 for that
unit.

## C8 verbatim gaps · depends on C7 · `pr/C8-verbatim` · general-purpose Opus

Finishes the open-web verbatim layer that the C7 rerun left partial
(validation.md "Open items", blocked.md "C7 rerun verbatim gaps"). Runs
from the main checkout, because the EKI lists in `content/_internal/` are
gitignored; findings are committed through a separate worktree on
`pr/C8-verbatim`.

- One fresh `general-purpose` Opus agent per unit (coder-opus has no web
  search), for units 01, 03–08, 11 and 12, each with a fresh search budget,
  English notes first, then items and dialogue lines.
- Each agent only records: exact or near-verbatim matches with URL, in
  that unit's Verbatim section of `validation.md`, plus what it searched.
  No fixes in C8.
- A new match becomes a fix PR `fix(content): unit NN verbatim` in a fresh
  session, like C7's fix PRs.

→ verify: every listed unit's Verbatim section says "complete" with its
search list; "Open items" no longer lists the verbatim layer.

## Escalate if

A finding is a judgement call about naturalness ("grammatical but odd").
Log it in `docs/plans/blocked.md` for Bjarne rather than rewriting on a hunch.

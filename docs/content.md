# Content

**Status, 2026-12-03:** units 1 to 12 (A1) were built. The weekly A2
units below never started, because the app is shut down at the end of
January 2027 (P3).

How the curriculum is made, checked and licensed. The build plans for it
are `docs/plans/02-content-build.md` and `docs/plans/C-content.md`.

## Curriculum pipeline

Separate Claude sessions per stage, so validation never grades its own work.
Each stage reads only the previous stage's output and writes a file the next
one can check. Stages 1–2 run once for A1 + A2. Stages 3–4 repeat per unit,
and become the weekly A2 process (replacing the old `estonian-next-batch`
skill).

| Stage | Input | Output | Check |
|---|---|---|---|
| 1. Research | EKI A1/A2 lists, Harno A1/A2 exam descriptions, Keeleklikk and textbook tables of contents, old units 1–7 | `research.md`: grammar, vocabulary and situations A1 and A2 require | Every claim has a source |
| 2. Reasoning | `research.md` | `sequence.md`: grammar order and dependencies, which topics carry which grammar | No unit needs grammar not yet introduced |
| 3. Design | `sequence.md`, unit JSON format | `curriculum.md` (unit → goal, topic, grammar, vocab), then unit JSON, one unit per session | Build script validates the JSON |
| 4. Validation | curriculum + units, without the design reasoning | `validation.md` with findings per unit; fixes go back to stage 3 | See below |

Validation checks:
- Morphology: every Estonian word form through Vabamorf/EstNLTK. Unknown
  forms are flagged.
- Coverage of the EKI A1 list per unit (internal only, see Copyright).
- Sequencing: each phrase only uses grammar from its unit or earlier.
- English-speaker fit: no leftover Bjarne references, no notes for speakers
  of one language, grammar notes start from zero. `grep -i "bjarne\|hamburg"`
  finds nothing unintended. German and *saksa* are allowed since P18.
- Independent back-translation: a fresh session translates the Estonian to
  English without seeing the given English; mismatches are flagged.
- No sentence matches a source verbatim (short everyday phrases excepted).

Content rules for English speakers: replace Bjarne-specific phrases with
neutral ones (a few rotating names, several home countries from all over
the world, Germany among them, no notes for speakers of one language), keep
"Minu nimi on …" as the learner's own pattern, explain cases from zero,
compare õ/ü/ä to English sounds where possible.

## Copyright

Not legal advice. EU/German rules as they apply to the pipeline:

- Free to use: the language itself. Words, grammar rules, endings, which
  topics A1 covers and in which order. Facts and ideas.
- Protected: other people's text. Textbook explanations, example sentences,
  dialogues, exercises, Keeleklikk content.
- Word lists carry an extra EU database right: taking a substantial part of
  the EKI lists can be restricted even though each word is free.

Rules:
1. Research collects facts and records a source for each.
2. Design writes every sentence, explanation and dialogue from scratch.
3. Validation flags verbatim matches with sources.
4. EKI lists only for internal coverage checks. No public coverage stat and
   no list in the app unless the EKI license allows it (license page
   returned 403 on 2026-09-29).

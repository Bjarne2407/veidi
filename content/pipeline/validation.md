# Validation (stage C7)

Findings for units 01–12, from fresh sessions that saw only `curriculum.md`
and the unit JSON (plan `docs/plans/C-content.md`, pipeline in
`docs/content.md`). C7 records findings and fixes nothing. The orchestrator
turns each unit with blocking findings into a `fix(content): unit NN …` PR,
then C7 reruns for that unit.

Severity:

- **blocking**: wrong Estonian, English that means something else, grammar
  a unit hasn't taught yet and doesn't present as a set phrase, or a broken
  rule from `docs/content.md`. Fix before release.
- **minor**: worth fixing, not wrong (tags, missing `alt` or `strict`,
  small gaps in a note).
- **judgement**: grammatical, but maybe odd or unnatural. A human decides.
  These are listed for Bjarne in `docs/plans/blocked.md` and nobody should
  rewrite them on a hunch.

How each check ran, one fresh session each:

- **Morphology**: `scripts/content/morph/check.py` runs every Estonian word
  form through Vabamorf (EstNLTK 1.7.5) with guessing off, then a session
  sorted real errors from false alarms.
- **Sequencing**: every Estonian string compared with the grammar
  `curriculum.md` places in that unit or earlier.
- **Coverage**: not run, see each unit.
- **English-speaker fit**: the grep, German traces, grammar notes from zero,
  sound comparisons, names and countries, English wording, `alt` and
  `strict`.
- **Back-translation**: one session translated an Estonian-only extract
  (741 lines) without seeing the English, and a second one compared the two.
- **Verbatim**: exact-phrase web searches for longer Estonian sentences,
  dialogue lines and grammar-note sentences.

The same problem can show up under several checks. Each listing keeps the
wording of the check that found it.

## Summary

Findings per unit, all checks together (blocking / minor / judgement).

| Unit                               | Blocking | Minor | Judgement |
| ---------------------------------- | -------- | ----- | --------- |
| 01 Hello and how Estonian sounds   | 0        | 2     | 0         |
| 02 Who I am and who you are        | 0        | 0     | 0         |
| 03 Asking and answering            | 0        | 0     | 0         |
| 04 What I do every day             | 0        | 1     | 0         |
| 05 Things, plurals and describing  | 0        | 0     | 0         |
| 06 Numbers, prices and food        | 0        | 0     | 0         |
| 07 Wanting, being able, having to  | 1        | 1     | 0         |
| 08 My home and my town             | 0        | 0     | 0         |
| 09 Places, people and what I have  | 0        | 0     | 0         |
| 10 Likes, feelings and the weather | 0        | 0     | 0         |
| 11 Time, days and dates            | 0        | 1     | 0         |
| 12 Plans and what happened         | 0        | 1     | 0         |
| **All**                            | **1**    | **6** | **0**     |

Checks in this file: Morphology, Coverage.

## Across units

### Morphology: tool notes

- Vabamorf via EstNLTK 1.7.5 (`scripts/content/morph/check.py`), guessing, proper-name guessing and disambiguation off, so every possible reading counts.
- 1353 Estonian strings (item `et`, `alt`, `cloze`, lesson `shadow`, dialogue lines, sound pair words), 3899 word forms. 20 tokens unknown (13 distinct forms), 19 of them personal names; only "vanna" is a real error. 1668 `words` entries checked; one `removed` item skipped.
- Limit: Vabamorf only confirms a form exists. A wrong case that is still a real word passes; case and agreement belong to the sequencing and back-translation checks.
- Dismissed, names Vabamorf lacks (correctly inflected): Sam, Omar, Priya, Ahmed, Okafor, Lucas, Aisha, Mateo, Hana, Omari (gen.), Omarile (all.), Pontu (dog name).
- Dismissed, known place and person names tagged as proper nouns, forms checked: Austraaliast, Iirimaalt, Iirimaal, Indiast, Indias, Nigeeriast, Kanadas, Kanadast, Mehhikos, Jaapanist, Brasiilias, Soomest, Soomes, Eestis, Tallinnas, Tallinnasse, Tartus, Tartusse, Pärnusse, Pärnust, Viljandisse, Kuressaares, Saaremaal, Tom, Daniel, Maria, Kertu, Siim, Liis.
- Lemma conventions mapped in the script (`LEMMA_ALIASES`), not errors: "meie", "teie", "nemad" (Vabamorf files them under "mina", "sina", "tema"); "pole" (under "olema"); "palun" (Vabamorf has only the verb "paluma").

## Unit 01 · Hello and how Estonian sounds

### Morphology

- minor · `u01-2-05` · `words` lists "aeglane", but the sentence has "aeglasemalt" (comparative adverb); no form in the item is "aeglane" itself. Fine for coverage.
- minor · `c01-3-03` · same: "aeglasemalt" against `words` "aeglane".

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 02 · Who I am and who you are

### Morphology

- none

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 03 · Asking and answering

### Morphology

- none

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 04 · What I do every day

### Morphology

- minor · `c04-3-08` · same: "aeglasemalt" against `words` "aeglane".

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 05 · Things, plurals and describing

### Morphology

- none

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 06 · Numbers, prices and food

### Morphology

- none

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 07 · Wanting, being able, having to

### Morphology

- blocking · `u07-3 sound pair 2` · "vanna" (glossed "into the bath") is not an Estonian form. "vann" has the short illative "vanni" (long form "vannisse"); Vabamorf does not know "vanna". The u07-3 sound note also uses "vanna" as the long-n partner of "vana", so the pair and the note both need a different word.
- minor · `c07-3-04` · same as unit 01: "aeglasemalt" against `words` "aeglane".

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 08 · My home and my town

### Morphology

- none

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 09 · Places, people and what I have

### Morphology

- none

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 10 · Likes, feelings and the weather

### Morphology

- none

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 11 · Time, days and dates

### Morphology

- minor · `c11-2-11` · `words` lists "öö", but the sentence has "Öösel", which Vabamorf treats as its own adverb lemma "öösel". The item note already calls it a one-off form; fine for coverage.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 12 · Plans and what happened

### Morphology

- minor · `c12-1-10` · `words` lists "külla" as a base form. Vabamorf reads it as the short illative of "küla"; ÕS has "külla" as an adverb in "külla tulema", so not wrong, but it breaks the pattern the other items follow (which would give "küla").

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

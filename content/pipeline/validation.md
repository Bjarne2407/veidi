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

| Unit                               | Blocking | Minor  | Judgement |
| ---------------------------------- | -------- | ------ | --------- |
| 01 Hello and how Estonian sounds   | 0        | 4      | 0         |
| 02 Who I am and who you are        | 0        | 2      | 1         |
| 03 Asking and answering            | 0        | 0      | 0         |
| 04 What I do every day             | 0        | 2      | 0         |
| 05 Things, plurals and describing  | 0        | 0      | 0         |
| 06 Numbers, prices and food        | 0        | 1      | 0         |
| 07 Wanting, being able, having to  | 1        | 4      | 1         |
| 08 My home and my town             | 0        | 2      | 0         |
| 09 Places, people and what I have  | 0        | 3      | 0         |
| 10 Likes, feelings and the weather | 0        | 4      | 0         |
| 11 Time, days and dates            | 0        | 2      | 2         |
| 12 Plans and what happened         | 0        | 4      | 0         |
| **All**                            | **1**    | **28** | **4**     |

Checks in this file: Morphology, Sequencing, Coverage.

## Across units

### Morphology: tool notes

- Vabamorf via EstNLTK 1.7.5 (`scripts/content/morph/check.py`), guessing, proper-name guessing and disambiguation off, so every possible reading counts.
- 1353 Estonian strings (item `et`, `alt`, `cloze`, lesson `shadow`, dialogue lines, sound pair words), 3899 word forms. 20 tokens unknown (13 distinct forms), 19 of them personal names; only "vanna" is a real error. 1668 `words` entries checked; one `removed` item skipped.
- Limit: Vabamorf only confirms a form exists. A wrong case that is still a real word passes; case and agreement belong to the sequencing and back-translation checks.
- Dismissed, names Vabamorf lacks (correctly inflected): Sam, Omar, Priya, Ahmed, Okafor, Lucas, Aisha, Mateo, Hana, Omari (gen.), Omarile (all.), Pontu (dog name).
- Dismissed, known place and person names tagged as proper nouns, forms checked: Austraaliast, Iirimaalt, Iirimaal, Indiast, Indias, Nigeeriast, Kanadas, Kanadast, Mehhikos, Jaapanist, Brasiilias, Soomest, Soomes, Eestis, Tallinnas, Tallinnasse, Tartus, Tartusse, Pärnusse, Pärnust, Viljandisse, Kuressaares, Saaremaal, Tom, Daniel, Maria, Kertu, Siim, Liis.
- Lemma conventions mapped in the script (`LEMMA_ALIASES`), not errors: "meie", "teie", "nemad" (Vabamorf files them under "mina", "sina", "tema"); "pole" (under "olema"); "palun" (Vabamorf has only the verb "paluma").

### Sequencing: across units

- Whole objects in the base or genitive form (total/partial object is unit 23) appear from unit 7 on (`u07-2-02`, `c08-2-05`, `c09-1-02`, `c09-1-03`, `c09-3-07`, `c09-3-14`, `c10-3-15`, `c12-3-10`). No note says why these objects are not partitive; the u07-3 note says "partitive" right above "Kas ma saaksin menüü?". Rated minor (the forms look like the base form or a partitive to a learner); the orchestrator may upgrade.
- "mitte" is used (`c07-3-09`, u10 dialogue) but never taught.
- ja / aga joining clauses (unit 24) is used from unit 2; flagged once, in unit 02.
- Every grammar note covers what curriculum.md gives its unit, and every forward pointer in the notes matches curriculum.md.

## Unit 01 · Hello and how Estonian sounds

### Morphology

- minor · `u01-2-05` · `words` lists "aeglane", but the sentence has "aeglasemalt" (comparative adverb); no form in the item is "aeglane" itself. Fine for coverage.
- minor · `c01-3-03` · same: "aeglasemalt" against `words` "aeglane".

### Sequencing

- minor · `c01-1-05`, `u01-2-08` · "Head ööd!" and "Head aega!" use the partitive (unit 6). The u01-1 note marks only tere + word greetings as learn-whole; c01-1-05's note doesn't call it a set phrase, u01-2-08 has no note.
- minor · `d01-06` · "Ma ei saa aru." (negation, unit 4) is presented as a chunk but tagged `g:no-articles-gender`, which the sentence does not exercise.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 02 · Who I am and who you are

### Morphology

- none

### Sequencing

- minor · `c02-3-03` · "Meie õpetaja on eestlane." uses meie as possessive "our" (unit 8); the notes gloss minu, tema, sinu, teie as possessives but never meie; no item note.
- minor · `c02-1-06`, `c02-3-06` · "Mina olen Tom ja tema on Kai.", "Mina olen inglane, aga tema on šotlane." join clauses with ja / aga (unit 24). aga is glossed in the item note, ja never as a clause joiner. Plausibly plain A1 vocabulary; recurs in later units, flagged once.
- judgement · `u02-dialogue` line 11 (Mari) · "Väga meeldiv! Me oleme valmis." A teacher ending an introduction with "We're ready" reads abrupt and unmotivated.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 03 · Asking and answering

### Morphology

- none

### Sequencing

- none (numbers 0–10 before unit 6 are intended: curriculum.md lists "phone numbers up to ten" in unit 3)

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 04 · What I do every day

### Morphology

- minor · `c04-3-08` · same: "aeglasemalt" against `words` "aeglane".

### Sequencing

- minor · `d04-07` (also shadow and dialogue) · "Me läheme välja." välja is a where-to adverb; koju, siia and sisse get a note, välja none.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 05 · Things, plurals and describing

### Morphology

- none

### Sequencing

- none

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 06 · Numbers, prices and food

### Morphology

- none

### Sequencing

- minor · `c06-1-04`, `u05-3-04`, `u05-2-06` · partitive after a number ("kolmkümmend eurot", "kaheksa eurot", "kakskümmend kaks aastat") without `g:partitive-uses`, which siblings `u05-3-01`, `u05-2-05` carry. Tag mismatch.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 07 · Wanting, being able, having to

### Morphology

- blocking · `u07-3 sound pair 2` · "vanna" (glossed "into the bath") is not an Estonian form. "vann" has the short illative "vanni" (long form "vannisse"); Vabamorf does not know "vanna". The u07-3 sound note also uses "vanna" as the long-n partner of "vana", so the pair and the note both need a different word.
- minor · `c07-3-04` · same as unit 01: "aeglasemalt" against `words` "aeglane".

### Sequencing

- minor · `u07-2-02` (also shadow and note) · "Kas ma saaksin menüü?" has a whole object (unit 23); the u07-3 note says "put a noun after them in the partitive" and then uses this sentence without explaining it.
- minor · `c07-3-09` · "Kahjuks mitte." mitte is never taught (unit 4 teaches ei and pole); item note says "a polite no" but doesn't mark a set phrase; tagged `g:negation`.
- minor · `c07-1-07`, `u07-3-03` · "Ma ei taha täna süüa teha.", "Kas sa oskad süüa teha?" use the da-infinitive but lack `g:infinitives`, unlike the other modal + da items.
- judgement · `c07-3-07` (also dialogue line 2) · "Kas täna on vaba laud?" avoids the having construction; on the phone "Kas teil on täna vaba laud?" is more usual.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 08 · My home and my town

### Morphology

- none

### Sequencing

- minor · `u08-2` grammar note · says "You met -st in unit 1 already: Ma olen Kanadast." That item (`d01-02`) was removed; the learner first meets -st in unit 2 ("Ma olen pärit Austraaliast").
- minor · `c08-2-05` (also shadow) · "Pane piim külmkappi." whole object after an imperative (unit 23), unexplained.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 09 · Places, people and what I have

### Morphology

- none

### Sequencing

- minor · `c09-1-02`, `c09-1-03`, `c09-3-07`, `c09-3-14` · "Pane tass lauale.", "Võta võtmed laualt.", "Anna mulle see raamat, palun.", "Anna see Omarile." whole objects (unit 23); the u09-3 note stresses partitive objects and never explains these.
- minor · `u09-dialogue` line 13 (Daniel) · "Homme lähen ma talle külla." külla minema not glossed until unit 12 (`c12-1-10`).
- minor · `u09-dialogue` line 5 (Kadri) · "Sul on koer?" question by intonation only; unit 3 teaches kas and verb-first questions.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 10 · Likes, feelings and the weather

### Morphology

- none

### Sequencing

- minor · `u10-dialogue` line 13 (Kertu) · "Siis me võime koos jalutama minna." verb third, against the V2 rule from unit 3 that u10-1 restates. Acceptable colloquially but contradicts the notes ("Siis võime me …").
- minor · `u10-dialogue` line 2 (Mateo) · "Mitte eriti hästi." mitte not taught, not marked as a set phrase.
- minor · `c10-3-15` (also shadow) · "Pane müts pähe!" whole object (unit 23), same note gap.
- minor · `c10-3-03`, `c10-3-04` · "Väljas on külm.", "Täna on soe." tagged `g:feelings-states` but are weather sentences; the feelings pattern is "Mul on külm". Arguable tag mismatch.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 11 · Time, days and dates

### Morphology

- minor · `c11-2-11` · `words` lists "öö", but the sentence has "Öösel", which Vabamorf treats as its own adverb lemma "öösel". The item note already calls it a one-off form; fine for coverage.

### Sequencing

- minor · `u11-dialogue` line 1 (Siim) · "Kas sul on reedel aega?" partitive with a positive "have" question; the u09-2 note teaches partitive with having only after numbers and after ei ole / pole.
- judgement · `c11-3-08` · "Mitmendal mail kontsert on?" verb last after a full noun subject; the unit 3 note says verb-last only with short pronouns. "Mitmendal mail on kontsert?" may sound more natural.
- judgement · `u11-dialogue` line 4 (Priya) · "Kahjuks töötan ma reedel õhtul." Unit 12 says "reede õhtul" for the same idea. Both occur; which to teach is a human call.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

## Unit 12 · Plans and what happened

### Morphology

- minor · `c12-1-10` · `words` lists "külla" as a base form. Vabamorf reads it as the short illative of "küla"; ÕS has "külla" as an adverb in "külla tulema", so not wrong, but it breaks the pattern the other items follow (which would give "küla").

### Sequencing

- minor · `c12-3-18` (also shadow) · "Kohtumiseni!" uses the terminative -ni (unit 18); glossed "until we meet" but not marked learn-whole.
- minor · `u12-dialogue` line 4 (Hana) · "Me sõitsime reede õhtul." genitive day before õhtul; unit 11 taught only "reedel" / "reedel õhtul", so this form is new and unexplained.
- minor · `c12-3-10` · "Ma sain sõbralt kirja." whole (genitive) object after saama (unit 23), unexplained.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

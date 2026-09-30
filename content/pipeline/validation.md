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
| 01 Hello and how Estonian sounds   | 0        | 9      | 1         |
| 02 Who I am and who you are        | 0        | 7      | 3         |
| 03 Asking and answering            | 0        | 2      | 0         |
| 04 What I do every day             | 0        | 7      | 1         |
| 05 Things, plurals and describing  | 0        | 4      | 1         |
| 06 Numbers, prices and food        | 0        | 6      | 1         |
| 07 Wanting, being able, having to  | 1        | 10     | 1         |
| 08 My home and my town             | 2        | 6      | 0         |
| 09 Places, people and what I have  | 0        | 8      | 1         |
| 10 Likes, feelings and the weather | 0        | 7      | 1         |
| 11 Time, days and dates            | 0        | 8      | 3         |
| 12 Plans and what happened         | 0        | 10     | 1         |
| **All**                            | **3**    | **84** | **14**    |

Checks in this file: Morphology, Sequencing, Coverage, English-speaker fit.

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

### English-speaker fit: across units

- `alt` is missing where the notes teach an alternative a learner will type: pronoun drop, fronting with the verb second, `laual` = `laua peal`, optional `ilma`, `pole` = `ei ole`. Units 5–8 and 10–12 have no `alt` at all, unit 9 has two.
- `strict` is uneven: many one-letter-swap items (ma/sa/ta/te, mul/sul, mulle/sulle, olen/oled) are not strict while their neighbours are.
- Both were rated from the contract comments only; if the answer checker already normalises pronoun drop or word order, some `alt` findings fall away.

### English-speaker fit: grep

```
$ grep -ri "bjarne\|german\|saksa\|hamburg" content/
$ echo $?
1
```

Empty. No German-speaker traces beyond the grep either: sound comparisons use English words only (a few flagged as British or Scottish). Names rotate across 22 names and home countries across 13; "Minu nimi on …" is kept as the learner's pattern (`d01-01`).

## Unit 01 · Hello and how Estonian sounds

### Morphology

- minor · `u01-2-05` · `words` lists "aeglane", but the sentence has "aeglasemalt" (comparative adverb); no form in the item is "aeglane" itself. Fine for coverage.
- minor · `c01-3-03` · same: "aeglasemalt" against `words` "aeglane".

### Sequencing

- minor · `c01-1-05`, `u01-2-08` · "Head ööd!" and "Head aega!" use the partitive (unit 6). The u01-1 note marks only tere + word greetings as learn-whole; c01-1-05's note doesn't call it a set phrase, u01-2-08 has no note.
- minor · `d01-06` · "Ma ei saa aru." (negation, unit 4) is presented as a chunk but tagged `g:no-articles-gender`, which the sentence does not exercise.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- minor · `u01-2 grammar` · b, d, g are "without voice": voicing is never explained (unit 3 then says "not voiced"). Unit 5's "no buzz of the voice" would do at first use.
- minor · `u01-1 grammar` (õ row) · "no English match", but from unit 9 on the course compares õ to English (between _but_ and _bird_); the first explanation should carry it.
- minor · `u01-2 grammar`, pair te/tee · `te` glossed only "you (several)"; from unit 2 on it is "(several, or polite)", and the learner first meets it in the polite `Kas te räägite inglise keelt?`.
- minor · `d01-06` · cloze hint "aru saama = understand" contains the gap word `aru`.
- minor · `d01-05` · not strict (te/ta); unit 1 has no strict items.
- judgement · `u01-2-03` · note "see means this, that or it; there is no separate word for it" can read as "no word for this at all". Wording call.

## Unit 02 · Who I am and who you are

### Morphology

- none

### Sequencing

- minor · `c02-3-03` · "Meie õpetaja on eestlane." uses meie as possessive "our" (unit 8); the notes gloss minu, tema, sinu, teie as possessives but never meie; no item note.
- minor · `c02-1-06`, `c02-3-06` · "Mina olen Tom ja tema on Kai.", "Mina olen inglane, aga tema on šotlane." join clauses with ja / aga (unit 24). aga is glossed in the item note, ja never as a clause joiner. Plausibly plain A1 vocabulary; recurs in later units, flagged once.
- judgement · `u02-dialogue` line 11 (Mari) · "Väga meeldiv! Me oleme valmis." A teacher ending an introduction with "We're ready" reads abrupt and unmotivated.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- minor · `c02-1-01`, `c02-1-03`, `c02-2-06`, `c02-3-04`, `d05-06` · Ma olen … / Kust sa pärit oled? not strict, while `d01-03` and `u01-6-01` are, in the unit that teaches olen/oled/on.
- minor · `u02-3 grammar` vs `d01-03`, `c02-1-03` · the note says "Olen tudeng is also correct" and teaches mina/tema, but no sentence item accepts `Olen tudeng.` or `Mina olen tudeng.`.
- minor · `c02-3-03` · meie = "our" appears only in the cloze hint; the note explains my, your, his/her but not our.
- minor · `c02-2-01` · no `alt` for `Mis on sinu nimi?`.
- minor · `u02-dialogue` Q4 · expects "teie, the polite form"; Mari greets two students and `c02-2-02` says `Mis teie nimi on?` also asks a group, so the plural reading is defensible.
- judgement · sound pair kari/kali · `kali` glossed "kvass", which many English speakers won't know.
- judgement · `u02-dialogue` · the teacher's "Nice to meet you! We're ready." reads oddly as a class opener.

## Unit 03 · Asking and answering

### Morphology

- none

### Sequencing

- none (numbers 0–10 before unit 6 are intended: curriculum.md lists "phone numbers up to ten" in unit 3)

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- minor · `u03-1 sound` · "voiced" unexplained (see unit 01).
- minor · `u01-3-02`, `u06-3-07`, `c03-1-03`, `c03-2-06` · sa/ma + oled/olen not strict, while `c03-2-05`, `c03-1-06` are.

## Unit 04 · What I do every day

### Morphology

- minor · `c04-3-08` · same: "aeglasemalt" against `words` "aeglane".

### Sequencing

- minor · `d04-07` (also shadow and dialogue) · "Me läheme välja." välja is a where-to adverb; koju, siia and sisse get a note, välja none.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- minor · `u03-4-05` · note says mida is the what from Mida see tähendab? but not why mida and not mis (explained only in unit 6).
- minor · `c04-1-03` · hint "live (polite)" drops the "several" reading the `en` gives.
- minor · `c04-2-02`, `d04-06`, `u03-5-01` · not strict (e.g. `Ta pole kodus.`), while 29 other items in the unit are.
- minor · `c04-1-01` … `c04-1-07` · the note teaches "Elan siin" (pronoun dropped), no item accepts it.
- minor · `u04-1` vs `u05-1` · "stem" is the verb minus -ma here, "stem form" is the noun genitive in unit 5; never set apart.
- judgement · `u04-dialogue` · Katrin says she's going out, both say "Bye!", next line she introduces Maria at the flat. Scene continuity unclear.

## Unit 05 · Things, plurals and describing

### Morphology

- none

### Sequencing

- none

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- minor · `u05-2 grammar` · "the adjective follows the noun too" means "takes the same ending" but reads as word order, contradicting "before the noun" on the same page.
- minor · `u05-3 grammar` · "a pair of black shoes is mustad kingad"; it just means "black shoes".
- minor · `u06-3-01`, `u06-3-04` · `Ta on pikk.`, `Ta on noor.` not strict.
- minor · whole unit · no `alt` anywhere, e.g. `c05-1-08 Poed on täna kinni.` does not accept `Täna on poed kinni.`.
- judgement · `u05-3 sound` · "The English r … can sound like l to Estonian ears" is dubious and needs a native check.

## Unit 06 · Numbers, prices and food

### Morphology

- none

### Sequencing

- minor · `c06-1-04`, `u05-3-04`, `u05-2-06` · partitive after a number ("kolmkümmend eurot", "kaheksa eurot", "kakskümmend kaks aastat") without `g:partitive-uses`, which siblings `u05-3-01`, `u05-2-05` carry. Tag mismatch.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- minor · `c06-2-02` · `Piima pole.` has no `alt` `Piima ei ole.` (`c04-2-02` accepts the equivalent).
- minor · `u02-3-03`, `c06-3-01` · the note says ilma is optional, yet `Suhkruta, palun.` and `Üks kohv piimata.` are not accepted.
- minor · `c06-1-03` · the hint "euro" is the gap word itself.
- minor · `c06-2-01` · `Mida te soovite?` not strict.
- minor · `u06-2 sound` · "vesi works the same way" as supi/suppi is not accurate: the stem `vee` has no middle consonant.
- judgement · `d02-04`, `d02-05`, dialogue · "For here or to go?" is American; the course is otherwise British (flat, mum, colour, bill, "take away" in u07).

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

### English-speaker fit

- minor · `u07-3 grammar` vs `u07-2-02` · "Put a noun after them in the partitive", then `Kas ma saaksin menüü?` which is not partitive; never explained.
- minor · `u07-1` title · says "da-infinitive", body says "da-form"/"ma-form"; units 10, 12 and the tag label use "infinitive". Terms never tied together.
- minor · `u07-2-01`, `u07-2-03` · tahaksin and sooviksin both taught as "I'd like", neither accepts the other.
- minor · `c07-2-02`, `u07-3-03`, `c07-1-11`, `d04-03` · not strict (e.g. `Sa ei pea ootama.`).
- minor · `u07-dialogue` line 1 · "Café Kuu" accented, while situation, title and Q1 say "cafe" and unit 8 "café". Inconsistent spelling.
- minor · `u07-dialogue` Q1 · "take away" (British) against unit 6's "to go".

## Unit 08 · My home and my town

### Morphology

- none

### Sequencing

- minor · `u08-2` grammar note · says "You met -st in unit 1 already: Ma olen Kanadast." That item (`d01-02`) was removed; the learner first meets -st in unit 2 ("Ma olen pärit Austraaliast").
- minor · `c08-2-05` (also shadow) · "Pane piim külmkappi." whole object after an imperative (unit 23), unexplained.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- blocking · `u08-1 grammar` · "That stem form is also a case of its own, the genitive." First use of "case" with no explanation of what a case is or that Estonian has many; unit 11 ("place cases") and the tag labels build on it. docs/content.md: "explain cases from zero".
- blocking · `u08-2 grammar` · "You met -st in unit 1 already: Ma olen Kanadast." That item (`d01-02`) is removed; the learner met -st in unit 2 (`Ma olen pärit Austraaliast`).
- minor · `u08-2 grammar` · sõitma used without a gloss (explained only in u12-1).
- minor · `u08-3 sound` · "let the pitch fall": pitch unexplained.
- minor · `c08-2-02` · "café" accented, units 6 and 7 use "cafe".
- minor · `c08-2-01` · `Kust sa tuled?` not strict.

## Unit 09 · Places, people and what I have

### Morphology

- none

### Sequencing

- minor · `c09-1-02`, `c09-1-03`, `c09-3-07`, `c09-3-14` · "Pane tass lauale.", "Võta võtmed laualt.", "Anna mulle see raamat, palun.", "Anna see Omarile." whole objects (unit 23); the u09-3 note stresses partitive objects and never explains these.
- minor · `u09-dialogue` line 13 (Daniel) · "Homme lähen ma talle külla." külla minema not glossed until unit 12 (`c12-1-10`).
- minor · `u09-dialogue` line 5 (Kadri) · "Sul on koer?" question by intonation only; unit 3 teaches kas and verb-first questions.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- minor · `u09-2 grammar` · "Estonian has no verb for have" is overstated (omama exists).
- minor · `c09-3-14`, `c09-3-07` vs `c09-2-08` · Anna is a name in lesson 2 (`Annal on suur pere`) and the command "give!" in lesson 3 (`Anna see Omarile`). Confusing on the same page.
- minor · `c09-2-05`, `c09-2-12`, `c09-2-14`, `c09-3-11` · mul/sul, mulle/sulle not strict, exactly what the unit teaches; the other 37 items are strict.
- minor · `c09-1-01` · `Raamat on laual.` has no `alt` `Raamat on laua peal.`, though the note says they are the same.
- minor · `u09-3 grammar` · "object" used before unit 10 defines subject and object.
- judgement · `u09-dialogue` · Kadri and Daniel reappear; in unit 3 Daniel is a doctor from Nigeria joining Kadri's club, here they are colleagues and his parents live in Ireland. Should recurring names keep their backstory?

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

### English-speaker fit

- minor · `c10-2-01` … `c10-2-14` (except `c10-2-09`, `c10-2-11`), `c10-3-11` · Mul/sul/Mulle items not strict.
- minor · `c10-1-01`, `c10-3-05`, `c10-3-06` · the note says "Word order is free", yet `Kohv meeldib mulle.`, `Vihma sajab.`, `Lund sajab.` are not accepted.
- minor · `u10-1 grammar` · "the da-infinitive from unit 7", which unit 7 called the "da-form".
- judgement · `u10-3 grammar` · "Estonians rarely say plus or minus" needs a native check ("miinus viis" is common).

## Unit 11 · Time, days and dates

### Morphology

- minor · `c11-2-11` · `words` lists "öö", but the sentence has "Öösel", which Vabamorf treats as its own adverb lemma "öösel". The item note already calls it a one-off form; fine for coverage.

### Sequencing

- minor · `u11-dialogue` line 1 (Siim) · "Kas sul on reedel aega?" partitive with a positive "have" question; the u09-2 note teaches partitive with having only after numbers and after ei ole / pole.
- judgement · `c11-3-08` · "Mitmendal mail kontsert on?" verb last after a full noun subject; the unit 3 note says verb-last only with short pronouns. "Mitmendal mail on kontsert?" may sound more natural.
- judgement · `u11-dialogue` line 4 (Priya) · "Kahjuks töötan ma reedel õhtul." Unit 12 says "reede õhtul" for the same idea. Both occur; which to teach is a human call.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- minor · `u11-2 grammar` · "place cases" depends on the unexplained "case" from unit 8.
- minor · `c11-3-16` · teisel korrusel = "on the second floor"; Estonian teine korrus is British "first floor" (see back-translation, where this is rated blocking).
- minor · `u11-2 sound` · "round o, as in lot" only works for British accents.
- minor · `c11-3-11` · hint "(of) February, on a date" is hard to parse.
- minor · `c11-2-09`, `c11-2-16` · not strict, while most items around them are.
- minor · `c11-2-07`, `c11-2-10` · the unit teaches verb-second reordering, yet `Ma lähen laupäeval turule.` and `Laupäeval lähen turule.` are not accepted.
- judgement · `u11-dialogue` · "Then the cinema is my present!" is not natural English.

## Unit 12 · Plans and what happened

### Morphology

- minor · `c12-1-10` · `words` lists "külla" as a base form. Vabamorf reads it as the short illative of "küla"; ÕS has "külla" as an adverb in "külla tulema", so not wrong, but it breaks the pattern the other items follow (which would give "küla").

### Sequencing

- minor · `c12-3-18` (also shadow) · "Kohtumiseni!" uses the terminative -ni (unit 18); glossed "until we meet" but not marked learn-whole.
- minor · `u12-dialogue` line 4 (Hana) · "Me sõitsime reede õhtul." genitive day before õhtul; unit 11 taught only "reedel" / "reedel õhtul", so this form is new and unexplained.
- minor · `c12-3-10` · "Ma sain sõbralt kirja." whole (genitive) object after saama (unit 23), unexplained.

### Coverage

- not run · the EKI lists were not available in this worktree. Run it from a checkout that has `content/_internal/`; the numbers go to the gitignored `content/_internal/coverage.md` only.

### English-speaker fit

- minor · `c12-3-06` · tuli = "came back"; "back" is not in the Estonian.
- minor · `u12-2 sound` · "rounded o, as in hot" only works for British accents.
- minor · `u12-2 sound` vs u01/u02/u06/u09–u11 · õ gets three recipes (o with flat lips; between but and bird; bed with the tongue pulled back). Make them consistent.
- minor · `c12-1-02`, `c12-2-01`, `c12-1-07` … · no `alt` although the unit teaches pronoun drop and reordering; "Tomorrow I'm going to Tartu" does not accept `Ma sõidan homme Tartusse.`, `Homme sõidan Tartusse.` or `Homme lähen ma Tartusse.` (and "going" invites minema).
- minor · `c12-1-01`, `c12-1-05` · not strict.
- minor · `c12-1-04`, `u12-2 grammar` · "ma-infinitive" here, "ma-form" in unit 7.
- judgement · `u12-dialogue` · "My sister has her birthday on Saturday." would more naturally be "It's my sister's birthday on Saturday."

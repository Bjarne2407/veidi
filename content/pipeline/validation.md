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
  These are listed for the owner in `docs/plans/blocked.md` and nobody should
  rewrite them on a hunch. The summary counts 19 judgement rows; they are 15
  distinct lines, because some show up under two checks.

## Open items

The rerun of 2026-09-30 (blocked.md "C7 coverage-open 09:10") ran coverage, the open-web verbatim layer and a new cast check.

- **Coverage, all 12 units**: done. Numbers and missing A1 words are only in the gitignored `content/_internal/coverage.md`. Adding vocabulary is a later content decision.
- **Cast**: done, no match (see Across units).
- **Verbatim, open-web layer**: done in stage C8 on 2026-10-01 for units 01, 03–08, 11 and 12 (unit 09 was done in the rerun). Every note sentence, item, shadow and dialogue line got a live exact-phrase search; each unit's Verbatim section ends with a "C8 2026-10-01" line that lists what was searched. No blocking match, six new minor ones (units 01, 04 and 11). Most searches ran on Seznam, whose index is smaller than Google's, so an empty result is fair evidence, not proof (see Verbatim: method).

How each check ran, one fresh session each:

- **Morphology**: `scripts/content/morph/check.py` runs every Estonian word
  form through Vabamorf (EstNLTK 1.7.5) with guessing off, then a session
  sorted real errors from false alarms.
- **Sequencing**: every Estonian string compared with the grammar
  `curriculum.md` places in that unit or earlier.
- **Coverage**: `scripts/content/coverage.ts` helpers (`parseLemmas`, `loadKnownLemmas`) against the EKI A1 list, exact lemma match on each item's `words`, removed items skipped. Per unit: A1 lemmas used, new ones, cumulative; plus the list of A1 lemmas no unit uses. All of it only in the gitignored `content/_internal/coverage.md`.
- **English-speaker fit**: the grep from `docs/content.md`, leftovers from the old course, grammar notes from zero,
  sound comparisons, names and countries, English wording, `alt` and
  `strict`.
- **Back-translation**: one session translated an Estonian-only extract
  (741 lines) without seeing the English, and a second one compared the two.
- **Verbatim**: exact-phrase web searches for longer Estonian sentences,
  dialogue lines and grammar-note sentences.

The same problem can show up under several checks. Each listing keeps the
wording of the check that found it.

## Summary

Findings per unit, all checks together (blocking / minor / judgement). The counts include the rerun of 2026-09-30 (one new blocking, four new minor; the blocking one, `c12-2-09`, was downgraded to minor by the owner's decision) and stage C8 of 2026-10-01 (six new minor: two in unit 01, one in unit 04, three in unit 11). The first five blocking findings were fixed in #35, #37, #39 and #40; their rows stay as the record of what C7 found.

| Unit                               | Blocking | Minor   | Judgement |
| ---------------------------------- | -------- | ------- | --------- |
| 01 Hello and how Estonian sounds   | 0        | 15      | 1         |
| 02 Who I am and who you are        | 0        | 10      | 4         |
| 03 Asking and answering            | 0        | 4       | 0         |
| 04 What I do every day             | 0        | 10      | 2         |
| 05 Things, plurals and describing  | 0        | 4       | 2         |
| 06 Numbers, prices and food        | 0        | 8       | 1         |
| 07 Wanting, being able, having to  | 1        | 13      | 2         |
| 08 My home and my town             | 2        | 9       | 0         |
| 09 Places, people and what I have  | 1        | 11      | 1         |
| 10 Likes, feelings and the weather | 0        | 7       | 1         |
| 11 Time, days and dates            | 1        | 14      | 4         |
| 12 Plans and what happened         | 0        | 12      | 1         |
| **All**                            | **5**    | **117** | **19**    |

Checks in this file: Morphology, Sequencing, Coverage, English-speaker fit, Back-translation, Verbatim, Cast (across units only).

## Across units

### Morphology: tool notes

- Vabamorf via EstNLTK 1.7.5 (`scripts/content/morph/check.py`), guessing, proper-name guessing and disambiguation off, so every possible reading counts.
- 1353 Estonian strings (item `et`, `alt`, `cloze`, lesson `shadow`, dialogue lines, sound pair words), 3899 word forms. 20 tokens unknown (13 distinct forms), 19 of them personal names; only "vanna" is a real error. 1668 `words` entries checked; one `removed` item skipped.
- Not checked: Estonian example words inside the lesson grammar and sound notes (HTML). A bad form that appears only in a note would pass.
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

The grep from `docs/content.md` ("Validation checks", English-speaker fit) over `content/` prints nothing and exits 1. No leftovers from the old course beyond the grep either: sound comparisons use English words only (a few flagged as British or Scottish). Names rotate across 22 names and home countries across 13; "Minu nimi on …" is kept as the learner's pattern (`d01-01`).

### Back-translation: across units

- Pass 1 translated 741 lines from an Estonian-only extract; a second session compared them with the given English. All dialogue question `answer` indexes are correct. `d01-02` is `removed` and was skipped.
- "(polite)" label convention: te / -ge forms are labelled "(polite)" on `d01-05`, `u03-4-05`, `c04-3-03`, `c04-3-05`, `u07-2-04`, `c07-3-03`, `c07-3-04`, `c09-3-10`, `c10-1-12`, but "(several, or polite)" on `c04-1-03`, `c04-3-02`, `c04-3-07`, `c09-3-06`. One convention to pick; logged once in unit 01 and again in unit 04 where one lesson mixes both.

### Verbatim: method

- No blocking match: nothing is copied from a source beyond stock phrases. The minor matches are 5-word phrasebook sentences, one word over the ~4-word exception in `docs/content.md`; whether they count as stock is left to the owner.
- 802 strings extracted: 161 dialogue lines, 181 item or shadow strings of 5+ words (50 of them 7+), 460 note sentences of 8+ words. Dialogue lines under 4 words count as excepted stock phrases.
- Offline, all 12 units: Tatoeba API exact-phrase query for every item/shadow string and every dialogue line of 4+ words (whole and per sentence, 0 errors); exact match and 5-word overlap against the EKI Sõnaveeb learner phrase list (sonaveeb.ee/learn, ~3,600 lines); 5-word (Estonian) and 6-word (English notes) overlap against downloaded pages: 19 en.wikibooks Estonian pages, Omniglot, the Wikivoyage phrasebook, three Wikipedia articles, Lingvist, Preply, coLanguage.
- Open web: WebSearch (ignores exact-phrase quotes, returns no snippets, so a web "none" is weak evidence) plus WebFetch to confirm. Full for units 01, 02, 04, 05, 07, 10; partial for 08 and 11; none for 03, 06, 09, 12, because the session hit its 200-search cap. Brave (honours quotes) rate-limited after ~20 queries; Bing returned nothing, DuckDuckGo showed a CAPTCHA, Mojeek, Qwant and Ecosia returned 403.
- Unreachable sources: Keeleklikk and Speakly (login), Quizlet (403), the EU Academy course (login), printed textbooks, EKI example corpora other than Sõnaveeb Learn.
- Dismissed as stock phrases or collocations: on Tatoeba "Kust sa pärit oled?", "Kui palju see maksab?", "See on minu oma.", "Kas sa tahad midagi?", "Kas sul on lemmikloom?", "Mis sul viga on?", "Kell on pool kolm."; on Sõnaveeb "Kas kõik on selge?", "Mul on väga kahju!"; in the notes "stress is always on the first syllable" and the month names. Two web hits are not teaching sources (a film titled "Tere! Mina olen Tom", an auto-translation page with "Kas sa oskad süüa teha?").
- To finish: rerun the open-web layer for units 03, 06, 08, 09, 11, 12 in a fresh session.
- Rerun 2026-09-30, units 01, 03–09, 11, 12 (the unfinished ones and every unit changed since C7), one fresh session per unit, then a gap pass per unit. The session's WebSearch budget (200) ran out during the gap passes and Brave, DuckDuckGo, Mojeek, Startpage and Bing then blocked or degraded scripted queries, so most note sentences got only the fetched-page check. Each unit's Verbatim section says what went through a live search.
- New source in the rerun: the 50languages / Goethe-Verlag "book2" EN–ET phrasebook. A separate session fetched all 100 lessons (1,800 pairs) and matched every item, alt, shadow and dialogue line of all 12 units against it: one copied pair (`c12-2-09`, kept as a stock phrase, minor), one 5-word stock question (unit 03), no shared 6-word run anywhere.
- Content after the rerun: #58 (American English) changed only English fields, so the Estonian results hold on current `main`.
- C8, 2026-10-01, units 01, 03–08, 11 and 12, one fresh web-capable session per unit, notes first. The WebSearch budget (200) is per session and was shared by all nine unit sessions, so it covered only the unit 01 notes, 31 unit 05 notes and 7 unit 11 notes. Everything else went through Seznam (search.seznam.cz), which honours exact-phrase quotes and shows snippets when queried about every 10 seconds, with a known phrase as a control every 10 queries. Units 04 and 08 also used Naver and Marginalia, unit 11 also the Internet Archive full-text book search, unit 05 also the MediaWiki search on Wikibooks, Wikipedia and Wikivoyage. Limit: Seznam's index is smaller than Google's; in the sensitivity checks it found most known phrases and Wikipedia sentences but missed some Wikibooks, Tatoeba and LearningApps pages. A "none" from C8 therefore means not found by exact phrase in Seznam's index.
- C8 result: no blocking match. New minor matches: two English note sentences in unit 01, one 5-word item in unit 04, two shadow lines and the clock table rows in unit 11 (printed phrasebooks and one textbook on the Internet Archive). Hits on pages that are not teaching sources, and runs under the word limits, are named as dismissed in each unit's C8 line.

### Cast: against other courses

Added in the rerun of 2026-09-30. One fresh session listed our recurring characters from the unit JSON (name, origin, role, relations) and compared them with the casts of Keeleklikk, Keeletee, "E nagu Eesti" and "Tere!". A matching cast is blocking.

- none · no shared cast. The only overlaps are common Estonian first names (Mari, Anna, Mart, Liis, Katrin, Toomas) and the surname Tamm, none with a shared origin, role or relation. E nagu Eesti has one recurring family (Robert Roosipuu, Lilli, Aunt Erika, Rain, Rita, Ilmar, Tõnis) and otherwise one-off pairs; Keeleklikk and Keeletee use one-off names per skit plus the grammar-video host Pille-Riin; Tere! exercises reuse Pille and Inge Kotkas. Nothing like our Priya, Tom, Kadri and Daniel Okafor, Liis and Sam, Siim or Mart.
- Sources: https://www.keeleklikk.ee/en/A/coursemap/list/1 , https://www.keeleklikk.ee/en/B1/coursemap/list/1 , https://eestielu.ca/learn-estonian-the-fun-way-with-keeleklikk/ , https://enagueesti.ee/en/1-5/ , https://enagueesti.ee/en/6-10/ , https://enagueesti.ee/en/11-15/ , https://kirjatark.ee/portfolio/digiharjutused-tere/
- Coverage: Keeleklikk and Keeletee through their full public lesson outlines (lesson text is behind a login); E nagu Eesti through the publisher's English translations of units 1–15 (16–20 not seen); Tere! only through its 88 public digital exercises, since the textbook dialogues are not online. Solid for the first three, partial for Tere!.

## Unit 01 · Hello and how Estonian sounds

### Morphology

- minor · `u01-2-05` · `words` lists "aeglane", but the sentence has "aeglasemalt" (comparative adverb); no form in the item is "aeglane" itself. Fine for coverage.
- minor · `c01-3-03` · same: "aeglasemalt" against `words` "aeglane".

### Sequencing

- minor · `c01-1-05`, `u01-2-08` · "Head ööd!" and "Head aega!" use the partitive (unit 6). The u01-1 note marks only tere + word greetings as learn-whole; c01-1-05's note doesn't call it a set phrase, u01-2-08 has no note.
- minor · `d01-06` · "Ma ei saa aru." (negation, unit 4) is presented as a chunk but tagged `g:no-articles-gender`, which the sentence does not exercise.

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `u01-2 grammar` · b, d, g are "without voice": voicing is never explained (unit 3 then says "not voiced"). Unit 5's "no buzz of the voice" would do at first use.
- minor · `u01-1 grammar` (õ row) · "no English match", but from unit 9 on the course compares õ to English (between _but_ and _bird_); the first explanation should carry it.
- minor · `u01-2 grammar`, pair te/tee · `te` glossed only "you (several)"; from unit 2 on it is "(several, or polite)", and the learner first meets it in the polite `Kas te räägite inglise keelt?`.
- minor · `d01-06` · cloze hint "aru saama = understand" contains the gap word `aru`.
- minor · `d01-05` · not strict (te/ta); unit 1 has no strict items.
- judgement · `u01-2-03` · note "see means this, that or it; there is no separate word for it" can read as "no word for this at all". Wording call.

### Back-translation

- minor · `d01-05` · ET "Kas te räägite inglise keelt?" · given "Do you speak English? (polite)" · back "(formal/plural you)" · "(polite)" hides the plural reading; see the label convention above.

### Verbatim

- minor · `d01-05` · "Kas te räägite inglise keelt?" verbatim in several phrasebooks; a 5-word stock question, one word over the exception · https://www.omniglot.com/language/phrases/estonian.php , https://en.wikibooks.org/wiki/Estonian/Common_phrases , https://lingvist.com/course/learn-estonian-online/resources/basic-estonian-words-and-phrases/
- minor · `u01-dialogue` line 6 · "Kas te räägite eesti keelt?" verbatim on Omniglot and Tatoeba #12029919; same stock pattern · https://www.omniglot.com/language/phrases/estonian.php , https://tatoeba.org/en/sentences/show/12029919
- minor · `d01-04` · "Ma räägin natuke eesti keelt." verbatim as a phrasebook entry; a 5-word stock sentence · https://www.phrasen.org/ee/ma-raeaegin-natuke-eesti-keelt , https://speaklanguages.com/estonian/phrases/basic-phrases
- rerun 2026-09-30 · open web: 5 of 6 dialogue lines and 4 of 4 items of 5+ words searched; line 9 is two stock phrases. Note sentences: 2 of 56 searched on the open web, all 56 checked for 6-word runs against 20 fetched pages (Preply, Wikivoyage, Omniglot, Wikipedia phonology, Wikibooks, Speakly, Lingvist and others). The other note searches were cut off by the search budget.
- minor · `u01-1` grammar · "Once you know the letters, you can read any word aloud." shares the 8-word run "once you know the letters, you can read" with the intro of a competing course's alphabet page ("once you know the letters, you can read nearly anything") and the 6-word run "you can read any word aloud" with a travel blog ("Once you learn how each letter is pronounced, you can read any word aloud correctly."). Over the 6-word limit, but the endings differ and the same run is a common way to describe phonetic spelling (it also appears in guides to Icelandic, Armenian, Arabic and Finnish), so minor, left to the owner · https://selgeks.ee/estonian-alphabet , https://estoniajourney.com/beyond-the-language-barrier-connecting-with-estonians/
- minor · `c01-1-01` note · "Works at any time of day, with anyone." is near-verbatim to a dictionary-style entry for tere, "Works at any time of day, in any situation."; a second page has "which works at any time of day". The shared 6 words are a generic collocation also used for greetings in other languages, so minor · https://nuenki.app/info/master_estonian_greetings , https://www.opifluent.com/blog/estonian-survival-phrases
- C8 2026-10-01 · open web: complete · 2 new matches above, both minor, no blocking match. Searched live: 56 of 56 note sentences of 8+ words (lesson grammar, sound notes, item notes, situations, goal), 4 of 4 distinct item and shadow strings of 5+ words, 6 of 6 dialogue lines of 4+ words, line 9 included. Engines: WebSearch for all 56 notes (one distinctive run each; it then hit the session cap of 200, so the Estonian strings did not get a second WebSearch) and Seznam, which honours quotes and shows snippets, for all 66 strings as exact-phrase queries. Seznam returned nothing for 62 strings, only the three known stock phrases recorded above ("Kas te räägite inglise keelt?", "Ma räägin natuke eesti keelt.", "Kas te räägite eesti keelt?", on the same kind of phrasebook pages plus Wiktionary and one more travel-blog post), and an unrelated page for one generic run. Not usable: DuckDuckGo html and lite (CAPTCHA), Brave (429), Bing (answers "no results" to every query, known phrases included), Mojeek (403), Yandex (CAPTCHA), Yahoo (500), Startpage, Marginalia and public SearXNG instances (blocked or rate-limited). Pages fetched: the 103 teaching, phrasebook and reference pages the searches returned (Preply, Talkpal, estoniajourney, selgeks.ee, konsta.app, opifluent, nuenki, Remitly, Lingvist, Omniglot, speaklanguages, Wikivoyage, Wikibooks, Wikipedia, Wiktionary and others), 97 of them readable (10 through archive.org copies, one PDF read by hand), each checked against all note text for 6-word runs and against all Estonian strings for 5-word runs. Not readable: surfacelanguages.com (domain gone), two polyglotclub.com pages, one dictzone.com page and one Medium post (403), the coLanguage pronunciation page (redirects to a login app). Dismissed as collocations or plain facts: "keep the stress on the first syllable" (a Talkpal tongue-twister tip), "stress is always on the first syllable" (konsta.app, already dismissed under method), "ta means both he and she" (folkways.today), "like the a in cat" (5 words).

### C9

- C9b 2026-10-02 · scope: `c01-3-06`, `c01-3-07` (new), `d01-05` (removed), nine "Forms:" triples.
- **Morphology.** `check.py --forms-units 01-01` exits 0. The Unit 01 block reports 0 unknown forms, 0 `words` entries that are no base form, 0 `words` entries no form of the item can have, 0 triples that differ from Vabamorf and 0 nouns without a triple in their first live item. The one capitalised form it lists is Sam, a name in names.txt. Checked by hand as well: all nine triples are correct nominative, genitive and partitive singular (hommik, hommiku, hommikut; päev, päeva, päeva; õhtu, õhtu, õhtut; öö, öö, ööd; nimi, nime, nime; aeg, aja, aega; probleem, probleemi, probleemi; kord, korra, korda; keel, keele, keelt). The `words` of `c01-3-06` and `c01-3-07` are base forms, complete, with nothing extra, and match the neighbours `d01-04` and `d01-05`. No finding.
- **Sequencing.** Checked both new phrases and all changed notes against units 1 and 2 of `curriculum.md`. `c01-3-06` and `c01-3-07` use a present-tense verb form, a kas question and te, all from later units, and both are marked "A chunk." like their neighbours, in a lesson whose grammar says to learn every phrase whole. The triples carry no case names, and the sentence in `c01-1-02` defers what the forms do to later units. No blocking finding.
  - minor · `c01-1-02`, `c01-1-03`, `c01-1-04` · The phrase shows hommikust, päevast and õhtust, and none of these is among the three forms in the note. The note does not say that the phrase uses a further form built on the second one, so a learner cannot link the triple to the word on the card.
  - minor · `c01-3-07` · The unit has so far given te only as "you (several)" (lesson u01-2 grammar and sound pairs). Here it addresses one person and the only signal is "(polite)" in `en`. The u01-3 grammar explains the stranger form for korrake and rääkige, not for te. The removed `d01-05` had the same gap.
- **Back-translation.** Compared the 13 blind translations with `en` of the 13 live items of u01-3. All match in meaning and register. `c01-3-06` "I speak English." and `c01-3-07` "Do you speak Estonian? (polite)" match, and the translator read te as formal or plural, which fits the "(polite)" tag. `u01-2-03` has "that" where the translator gave "this / that", which the item's note covers. No misspelling or grammar error was reported. No blocking or minor finding.
  - judgement · `c01-3-05` · The translator calls "Ei, vabandust." grammatical but slightly clipped as a standalone reply and names "Ei, kahjuks mitte" as the more idiomatic answer to a question like `c01-3-07`. The item is untouched, but it now serves as the no-answer to the new question.
- **English-speaker fit.** Checked notes, `en`, `cloze`, `hint`, tags, lesson order and situation for the two new items and the nine changed notes. Every cloze word occurs in its `et`. The hints "English" and "Estonian" do not mislead. The tags `t:not-understanding` and `g:no-articles-gender` exist in `tags.json` and match the neighbours. u01-3 has 13 live items. The explanatory sentence in `c01-1-02` is correct and readable from zero.
  - minor · `c01-1-03`, `c01-1-04`, `c01-1-05`, `d01-01`, `u01-2-07` · Five triples repeat a form (päeva, päeva; õhtu, õhtu; öö, öö; nime, nime; probleemi, probleemi). The sentence in `c01-1-02` does not say that two of the three forms can look the same, so a repeat can read as a typo. The first one comes on the very next card.
  - minor · `u01-2-08` · The note gives the forms of aeg, but the item never says what aeg means. It has no hint, no cloze and no gloss, and aja looks unlike aeg. The other eight nouns are glossed by a hint or a note.
  - minor · `c01-3-06` · The new phrase is in no shadow line and not in the dialogue, so inglise keelt is practised only on its own card. Unit 4 refers back to it as "the chunk from unit 1".
  - judgement · `c01-3-07` · This is a question the learner hears, not one the learner asks. It matches the dialogue line Liis says to Sam, but the lesson situation only describes the learner asking for a repeat and for slower speech.
  - judgement · `c01-3-07`, `c01-2-08` · "Jah, palun." now follows directly after "Kas te räägite eesti keelt?" and does not answer it. The fitting answer "Jah, natuke." comes one card later.
- **Grep.** `grep -ri "bjarne\|german\|saksa\|hamburg" content/` prints nothing.
- **Other.** Checked typos, fields against neighbours, references to the removed item and `ids.lock.json`. Both new items have the same fields as `d01-04`, and both ids and `d01-05` are in the lock file. No shadow line and no dialogue line uses the text of `d01-05`. The dialogue line "Kas te räägite eesti keelt?" is now backed by `c01-3-07`. The dialogue question option "Speak English" is a distractor and still works.
  - judgement · `d01-05` · With this item removed, the question "Do you speak English?" is taught nowhere in the course. inglise keelt remains only in the statements `c01-3-06` and unit 4 "Ta ei räägi inglise keelt." Whether a beginner course should drop that survival question is for the owner.

## Unit 02 · Who I am and who you are

### Morphology

- none

### Sequencing

- minor · `c02-3-03` · "Meie õpetaja on eestlane." uses meie as possessive "our" (unit 8); the notes gloss minu, tema, sinu, teie as possessives but never meie; no item note.
- minor · `c02-1-06`, `c02-3-06` · "Mina olen Tom ja tema on Kai.", "Mina olen inglane, aga tema on šotlane." join clauses with ja / aga (unit 24). aga is glossed in the item note, ja never as a clause joiner. Plausibly plain A1 vocabulary; recurs in later units, flagged once.
- judgement · `u02-dialogue` line 11 (Mari) · "Väga meeldiv! Me oleme valmis." A teacher ending an introduction with "We're ready" reads abrupt and unmotivated.

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `c02-1-01`, `c02-1-03`, `c02-2-06`, `c02-3-04`, `d05-06` · Ma olen … / Kust sa pärit oled? not strict, while `d01-03` and `u01-6-01` are, in the unit that teaches olen/oled/on.
- minor · `u02-3 grammar` vs `d01-03`, `c02-1-03` · the note says "Olen tudeng is also correct" and teaches mina/tema, but no sentence item accepts `Olen tudeng.` or `Mina olen tudeng.`.
- minor · `c02-3-03` · meie = "our" appears only in the cloze hint; the note explains my, your, his/her but not our.
- minor · `c02-2-01` · no `alt` for `Mis on sinu nimi?`.
- minor · `u02-dialogue` Q4 · expects "teie, the polite form"; Mari greets two students and `c02-2-02` says `Mis teie nimi on?` also asks a group, so the plural reading is defensible.
- judgement · sound pair kari/kali · `kali` glossed "kvass", which many English speakers won't know.
- judgement · `u02-dialogue` · the teacher's "Nice to meet you! We're ready." reads oddly as a class opener.

### Back-translation

- minor · `c02-1-06` (also `u02-1-shadow-1`) · ET "Mina olen Tom ja tema on Kai." · given "I'm Tom and she's Kai." · back "he / she" · every other tema/ta item in the unit gives "He / She"; Kai is mostly female so not wrong, but inconsistent.
- minor · `u02-2-shadow-2` · ET "Meeldiv tutvuda! Ja sina?" · the line before uses teie, this one sina. Shadow lines are separate drills, but heard back to back they may read as one exchange that switches register.
- minor · `u02-dialogue` line 9 · ET "Mis teie nimi on?" · given "What's your name?" · Mari is facing a class (line 7 "teie õpetaja" to the group), so teie could be plural; Q4's keyed answer "teie, the polite form" is the right index but its gloss rules out the group reading the scene suggests.
- judgement · `u02-dialogue` line 11 · ET "Väga meeldiv! Me oleme valmis." · given "Nice to meet you! We're ready." · meaning matches; a teacher closing with "We're ready" reads abrupt ("Alustame!" suggested).

### Verbatim

- none

### C9

- C9b 2026-10-02 · scope: `c02-1-07`, `c02-2-07`, `c02-2-08`, `c02-2-09`, `c02-3-07` (new), "Forms:" triples added to the notes of `d01-03`, `c02-1-01`, `c02-1-02`, `c02-1-03`, `u01-4-02`, `u01-3-01`, `u01-3-05`, `c02-3-06`.
- **Morphology.** `check.py --forms-units 02-02` exits 0. The Unit 02 block reports 0 unknown forms, 0 `words` entries that are no base form, 0 `words` entries no form of the item can have, 0 triples that differ from Vabamorf and 0 nouns without a triple in their first live item. The capitalised forms it lists are the names Omar and Priya (in names.txt) and Austraaliast, Iirimaalt, Indiast and Tom. The summary counts 18 triples in units 1 and 2, none differing. Checked by hand as well: all nine triples are correct nominative, genitive and partitive singular (tudeng, tudengi, tudengit; kanadalane, kanadalase, kanadalast; ameeriklane, ameeriklase, ameeriklast; arst, arsti, arsti; õpetaja, õpetaja, õpetajat; sõber, sõbra, sõpra; eestlane, eestlase, eestlast; inglane, inglase, inglast; šotlane, šotlase, šotlast). The `words` of the five new items are base forms, complete, with nothing extra, and follow the unit 1 sources (`c01-1-09`, `d01-07`, `c01-3-01`, `u01-2-06`, `u01-2-07`, `c01-2-03`, `u01-2-09`, `d01-06`, `u01-2-03`); the name Kai is left out as in `c02-1-04`. No finding.
- **Sequencing.** Checked the five new phrases and the eight changed notes against units 1 and 2 of `curriculum.md` and against `content/unit-01.json`. `c02-1-07` is Tšau (`c01-1-09`) plus mina olen, both available. `c02-2-07` joins the unit 1 chunk "Palun korrake." (`d01-07`, imperative) with "veel kord" from `c01-3-01`; korrake is in the exact unit 1 form and the note says "Two chunks from unit 1" and names korrake as the teie form, which matches the u01-3 grammar. `c02-3-07` is `d01-06` plus `u01-2-03` word for word (negation, mida and a present-tense verb are all later grammar) and its note says "Two chunks from unit 1". `c02-2-09` is two unit 1 single-word phrases (`c01-2-03`, `u01-2-09`) and all three `alt` lines use only unit 1 phrases. The triples carry no case names and no new grammar. No blocking finding.
  - minor · `c02-2-08` · "pole probleemi" is the unit 1 fixed phrase (`u01-2-07`, "A fixed phrase") in its exact form, with pole (negated olema, unit 4) and a partitive. The new note does not say it is a fixed phrase or that it comes from unit 1, unlike the notes of `c02-2-07` and `c02-3-07`.
- **Back-translation.** Compared the 38 blind translations with `en` of the 38 live items. All match in meaning and register, including the five new items: "Hi! I'm Kai.", "Please repeat that once more.", "Of course, no problem.", "Thank you, goodbye!" and "I don't understand. What does this mean?" (the given "that" is covered by the unit 1 note on see). The translator found no spelling or grammar error. Remarks carried over without a finding: Tšau also means bye (unit 1 says so), "Ma olen Kai" would also do, Tänan is a touch more formal than aitäh (unit 1 says so), nägemist is the everyday short form of nägemiseni, "mu sõber" is at least as common as "minu sõber", "Mis see tähendab?" is also heard, valmis can also mean finished, inglane is English and not British, arst is a medical doctor only, Kai is normally a woman's name (the course uses "she" in `c02-1-06`). The he / she mismatch on `c02-1-06` is already recorded above.
  - minor · `d01-03` (also `u01-4-03`, dialogue line 5) · tudeng is a university student only (the formal word is üliõpilane, a school pupil is õpilane). The given "student" is wider in American English, and neither the note nor the lesson grammar narrows it.
  - judgement · `c02-2-07` · The translator calls "Palun korrake veel kord." correct and understood by everyone but slightly textbook and mildly stiff, names "Palun öelge veel kord" and "Kas te saaksite korrata?" as what people often say, and would not change it for an A1 course.
  - judgement · `u01-4-01` · The translator notes that "Sa oled väga tubli!" is mostly said to children, pupils or learners and can sound a little patronising between adult equals. The item is untouched and its `en` "You're doing great!" matches the blind translation.
- **English-speaker fit.** Checked notes, `en`, `cloze`, `hint`, `alt`, tags, lesson order and situation for the five new items and the eight changed notes. Every cloze word occurs in its `et`. All tags exist in `tags.json`. Live items per lesson: u02-1 13, u02-2 13, u02-3 12. The notes of the new items are correct: Tšau is casual and Tere is the safe choice with a teacher, korrake is the teie form, "Muidugi, pole probleemi." and nägemist carry no sina or teie form. The triples follow the pattern unit 1 set up in `c01-1-02` ("Every noun has three basic forms like these, and later units show what they do"), the first form is always the word on the card or, for eestlased, the word the note names, and `c02-3-06` separates its two triples with a semicolon. No blocking finding.
  - minor · `c02-1-07` · No `alt` for "Tšau! Ma olen Kai.", which the translator calls equally fine. The lesson grammar explains the long forms only as contrast ("and somebody else is not"), and the note does not say why a plain self-introduction uses mina here. The missing `alt` was fixed after the first pass, see rerun 2026-10-02; the remark about the note still stands.
  - minor · `c02-2-09` · The cloze hint starts with "goodbye", which is unit 1's `en` for "Head aega!" (`u01-2-08`); nägemist was "Bye! / See you!" (`u01-2-09`). In the gap "Tänan, …!" the hint points a learner to head aega first. The `alt` list accepts that for the whole phrase; whether the gap does was not checked. The hint was fixed after the first pass, see rerun 2026-10-02, which also answers the open question: the gap does not accept head aega.
  - minor · `c02-2-08`, `c02-3-07` · Both carry a unit 1 grammar tag copied from their source item (`g:sound-length`, `g:no-articles-gender`). In `c02-2-08` the gap is Muidugi, which has no length point; for `c02-3-07` it is the tag already questioned on `d01-06` under Unit 01. The other three new items carry unit 2 grammar tags.
  - minor · `c02-1-03`, `u01-4-02` · The triples "arst, arsti, arsti" and "õpetaja, õpetaja, õpetajat" repeat a form. Nothing in unit 1 or 2 says that two of the three forms can look the same, so a repeat can read as a typo. Same gap as recorded under Unit 01 C9.
  - minor · `u01-3-01` · The note reads "minu = my, as in Minu nimi on … Forms: sõber, sõbra, sõpra." The quoted phrase ends in an ellipsis with no full stop, so the "Forms:" part runs into it.
  - judgement · `c02-1-07` · The greeting is the last card of u02-1, after the introductions it would open. It is also spoken by Kai, while the card before it ("Mina olen Tom ja tema on Kai.") is spoken by Tom about Kai, so the speaker changes without a signal.
  - judgement · `c02-2-09` · The note says "What you say on the way out", but the lesson situation is the teacher walking in and the first greeting. The card closes the lesson, which fits as an ending, not as part of the situation.
- **Grep.** `grep -ri "bjarne\|german\|saksa\|hamburg" content/` prints one line, the quote of this same command in the Unit 01 C9 section of `validation.md` (and now this line). No hit in any content file.
- **Other.** Checked typos, fields against neighbours, `ids.lock.json`, shadow lines and the dialogue. The five new items have the same fields as their neighbours (`id`, `et`, `en`, `note`, `cloze`, `hint`, `tags`, `words`, plus `alt` on `c02-2-09`; corrected in the rerun 2026-10-02: `c02-1-07` now carries `alt` as well); none is `strict`, and none differs from a neighbour by one letter. All five ids are in the lock file, each right after the last id of its lesson, and the lock diff only adds lines. No shadow line and no dialogue line changed; none uses a new phrase, and none contradicts one (Tom greets a classmate with Tere, which the note on `c02-1-07` allows). Kai is "she" in `c02-1-06` and nothing in `c02-1-07` conflicts with that. No typo found in the five items or the eight notes beyond the punctuation of `u01-3-01` above. No finding.
- rerun 2026-10-02 · scope: the `alt` of `c02-1-07` and the `hint` of `c02-2-09`, changed after the first pass. Done by a session that wrote neither the content nor the first pass. `git diff HEAD~1 HEAD -- content/unit-02.json` shows exactly these two fields and nothing else. `check.py --forms-units 02-02` exits 0 on the final file; the Unit 02 block still reports 0 unknown forms, 0 `words` entries that are no base form, 0 `words` entries no form of the item can have, 0 triples that differ from Vabamorf and 0 nouns without a triple, so the new `alt` string passes. The grep `grep -ri "bjarne\|german\|saksa\|hamburg" content/` hits only the two quotes of the command in `validation.md` (and now this line), no content file. Grading was run against the real `grade` and `answersFor` of `src/domain/grading.ts` with a throwaway script, items read from `content/unit-02.json`.
  - `c02-1-07`, full phrase (produce, dictate and tiles take the same list): "Tšau! Ma olen Kai." returns `ok`, "Tšau! Mina olen Kai." returns `ok`. "Tsau! Ma olen Kai." returns `almost`, "Tere! Ma olen Kai." and "Tšau! Olen Kai." return `wrong`. The gap accepts only Tšau (the `alt` has the same word count, so it adds the same word again); "Tsau" and "Tere" return `wrong` there, because a gap word under 8 letters gets no typo slack.
  - `c02-2-09`, gap "Tänan, …!": the accepted list is "nägemist", "nägemist!", "Tänan, head aega!" and "Aitäh, head aega!". "nägemist" returns `ok`, "nägemis" and "nagemist" return `almost`. "head aega", "Head aega!", "aega" and "nägemiseni" return `wrong`. The two head aega alternatives have three words against two in `et`, so `clozeWordIn` falls back to the whole sentence: the gap takes head aega only when the learner types the full sentence "Tänan, head aega!" into it, which nobody will.
  - `c02-2-09`, full phrase: "Tänan, head aega!" returns `ok`, as do "Tänan, nägemist!", "Aitäh, nägemist!" and "Aitäh, head aega!". "Tänan, nägemiseni!" returns `wrong`.
  - The `alt` of `c02-1-07` is correct: "Tšau! Ma olen Kai." is spelled right, is the same sentence with the short pronoun, has the same meaning and casual register, and is the more usual way to say it. It stands between `en` and `note` as in `c02-2-01` and `c02-2-05`, and is a full sentence with its punctuation like the other sentence alternatives. `words` keeps the base form mina, which covers ma. The first half of the earlier minor finding is resolved. No finding on the field.
  - The `hint` of `c02-2-09` is accurate: "bye, see you" is what unit 1 gives for nägemist (`u01-2-09`, "Bye! / See you!"), it no longer repeats unit 1's word for head aega (`u01-2-08`, "Goodbye!"), it does not contain the gap word, and its form matches other hints ("well, fine" in `c01-1-08`). The earlier minor finding on the hint is resolved.
  - minor · `c02-2-09` · The gap rejects "head aega" while the card's prompt, `en`, still says "Thank you, goodbye!". The cloze card shows `en` as the prompt and the hint under it (`src/app/session/card-step.tsx`). Unit 1 taught Goodbye = Head aega with Nägemist as an accepted alternative, and the full-phrase modes of this same card accept "Tänan, head aega!". So a learner who answers the prompt with the word unit 1 gave for it is marked wrong in one mode and right in the others, and the card is rated Again. Not blocking: the answer shown is correct Estonian, no wrong form is taught, and the new hint now points to nägemist. Not a judgement either: it is a correct answer graded wrong, and the three-word `alt` lines do nothing useful in the gap. The hint change lowers the chance of it but does not remove it.
  - judgement · `c02-2-09` · After the change the card gives two English words for the one gap: the prompt says "goodbye", the hint says "bye, see you". In unit 1 these are the glosses of two different phrases. Bringing `en` in line with unit 1 ("Thank you, bye!") would settle this and make the rejection above defensible; keeping "goodbye" keeps the prompt closer to head aega than to the expected word. Wording call for the owner.
  - Rerun count: 0 blocking, 1 minor, 1 judgement.

## Unit 03 · Asking and answering

### Morphology

- none

### Sequencing

- none (numbers 0–10 before unit 6 are intended: curriculum.md lists "phone numbers up to ten" in unit 3)

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `u03-1 sound` · "voiced" unexplained (see unit 01).
- minor · `u01-3-02`, `u06-3-07`, `c03-1-03`, `c03-2-06` · sa/ma + oled/olen not strict, while `c03-2-05`, `c03-1-06` are.

### Back-translation

- none

### Verbatim

- minor · `u03-3` shadow 1 · "Kui vana ta on? Ta on kuus aastat vana." Tatoeba #13945576 has "Kui vana ta on? – Ta on viiskümmend aastat vana." inside a longer mini-dialogue; only the number differs, both halves are stock A1 patterns · https://tatoeba.org/en/sentences/show/13945576
- minor · `u06-4-06`, `u03-1` shadow 2 · "Kas see on teie kott?" verbatim in the 50languages / Goethe-Verlag phrasebook, lesson 35 (their English: "Is that your bag?"); a 5-word stock question · https://www.goethe-verlag.com/book2/EN/ENET/ENET037.HTM
- rerun 2026-09-30 · open web: 6 of 14 dialogue lines, 10 of 17 items and shadows, 3 of 41 note sentences searched. The rest (53 strings) checked for word runs against fetched Keeleklikk course pages, the E nagu Eesti site, Wikibooks, Omniglot, Wikivoyage, Wiktionary, 50languages, Loecsen, Talkpal, eesti.pl and the veebipark A1 workbook PDF; longest overlap 4 words, all stock. No live search for those.
- C8 2026-10-01 · open web: complete · every extracted string got one live exact-phrase search: 59 of 59 note sentences of 8+ words (grammar and sound notes, item notes, situations; a distinctive 6 to 12 word run each, plus two 7-word sentences), 17 of 17 items and shadows of 5+ words (whole string; no alt or cloze reaches 5 words), 14 of 14 dialogue lines of 4+ words (13 distinct, the phone number line repeats). The count of note sentences is higher than the rerun's 41 because item notes and situations are split per sentence here. Engine: Seznam (search.seznam.cz, honors quotes, returns snippets), 10 seconds between queries, 11 of 11 known-phrase controls passed, no failed request. Depth check: Seznam finds sentences of the English Wikipedia "Estonian grammar" article by exact phrase, but its index is smaller than Google's, so a "none" is good evidence, not proof. 87 of 91 queries returned nothing. Hits: "Kas see on teie kott?" in the 50languages lesson 35 again (Czech edition, already recorded above); "Kust te pärit olete?" in several phrasebooks (4 words, excepted); "Kuidas see eesti keeles on?" in a comment on an Estonian Wikipedia user talk page (not a teaching source, 5-word stock question, dismissed); note `c03-3-01` "Say a phone number one digit at a time." against "say a phone number - one digit at a time" on a math education page (generic collocation, not a language source, dismissed). Pages fetched to confirm: et.wikipedia.org/wiki/Kasutaja_arutelu:Evlper, dreamrealizations.org/subquan/what-is-subquan, en.wikipedia.org/wiki/Estonian_grammar (depth check). Not searched: nothing. Result: no new match.

### C9

- C9b 2026-10-02 · scope: `c03-3-06` to `c03-3-12` (new), `u05-1-01`, `u05-1-02`, `c03-3-01` (removed), "Forms:" triples added to the notes of `c03-1-03`, `u06-2-06`, `u06-4-06`, `c03-2-01`, `c03-2-02`, `c03-2-03`, `c03-2-06`, `c03-2-07`, `u05-2-08`, `c03-3-08`, `c03-3-02`. Done by a session that did not write the content. The whole unit was read for context.
- **Morphology.** `check.py --forms-units 03-03` exits 0. The Unit 03 block reports 0 unknown forms, 0 `words` entries that are no base form, 0 `words` entries no form of the item can have, 0 triples that differ from Vabamorf and 0 nouns without a "Forms:" triple in their first live item. The capitalised forms it lists are the names Ahmed and Okafor (in names.txt) and Daniel and Nigeeriast. The summary line counts 5 removed items skipped over all units and nothing failing. Checked by hand as well: all eleven triples are correct nominative, genitive and partitive singular (hispaanlane, hispaanlase, hispaanlast; telefon, telefoni, telefoni; kott, koti, kotti; kolleeg, kolleegi, kolleegi; sõnaraamat, sõnaraamatu, sõnaraamatut; tualett, tualeti, tualetti; kodu, kodu, kodu; eksam, eksami, eksamit; telefoninumber, telefoninumbri, telefoninumbrit; number, numbri, numbrit; aasta, aasta, aastat). Each sits in the first live item that uses the noun; number is new in `c03-3-08` and has its triple there. The `words` of the seven new items are base forms, complete, with nothing extra: mul and minu are listed as mina, sa as sina, on and oled as olema, each number as itself. No finding.
- **Sequencing.** Checked the seven new phrases and the changed notes against units 1 to 3 of `curriculum.md` and against `content/unit-01.json` and `content/unit-02.json`. `c03-3-06` and `c03-3-08` use mul on (having, unit 9 in the curriculum); both notes say "A chunk", gloss mul on as I have and name unit 9. The other words of `c03-3-06` are available: väga (unit 1), lahke (`u01-3-09`), kolleeg (`c03-2-01`, one lesson earlier). `c03-3-07` joins two numbers with ja (unit 2) and on. `c03-3-09` is kes (`u01-3-07`) plus number, which `c03-3-08` introduces one card earlier. `c03-3-10` is the pattern of the removed `c03-3-01` with a shorter number. `c03-3-11` is the kas question and the easy no of lesson 1 with two nationalities of unit 2 (`c02-1-02`, `c02-1-01`), and its note says so. `c03-3-12` is kes with inglane and šotlane of `c02-3-06`; it joins two clauses with ja, which unit 2 already does (`c02-1-06`, recorded under Unit 02). The triples carry no case names. Numbers: every number from 0 to 10 is still introduced by a live item of u03-3 (1 `c03-3-06`, 2 `c03-3-07`, 3 `c03-3-08`, 4 `c03-3-09`, 7 and 8 `u05-1-03`, 9 and 10 `u05-1-04`, 5 and 0 `c03-3-10`, 6 `c03-3-02`). No card uses a number or a word before the card that teaches it: `c03-3-10` needs neli and üheksa, both earlier. The shadow line of u03-3 needs viis, kaks, null and kuus and the dialogue needs viis, kolm, kaks, üks, null, neli and kaheksa; all are covered by live items before the shadow step and the dialogue. `--shape` flags no live item of unit 3 and shows 13 live items in each of the three lessons. No blocking finding.
  - judgement · u03-3 order · The numbers are now met in the order 1, 2, 3, 4, 7, 8, 9, 10, 5, 0, 6. Nothing is used before it is taught, but 5 and 6 come after the bare lists "seitse, kaheksa" and "üheksa, kümme", and 5 and 0 arrive together inside the phone number of `c03-3-10`. The plan allows a shorter phone number as a replacement, so this is an ordering call for the owner.
  - judgement · `c03-3-06` · The numbers lesson now opens with a six-word sentence built on a chunk from unit 9, where the removed `u05-1-01` opened it with the three bare words üks, kaks, kolm. The sentence is correct and every other word is known; whether the first card of the lesson should be this heavy is for the owner.
- **Back-translation.** Compared the 39 blind translations with `en` of the 39 live items. 38 match in meaning and register, including six of the seven new items: "One and one is two.", "I have number three.", "Who is number four?", "My number is five four zero nine." (given as 5409), "Are you American? No, I'm Canadian." and "Who is English and who is Scottish?". The translator found no spelling or grammar error. Remarks carried over without a finding: sa, sinu and su are casual and the items say "(to a friend)"; te and teie can be polite or plural and the items say "(polite)"; tudeng is a university student only (recorded under Unit 02); "Kas siin on vaba?" is the idiomatic way to ask about a seat; see covers this and that, so "Who is this?", "What is that?" and "this is my bag" are equal to the given English; tualett came back as toilet where the course writes restroom; "Oled sa valmis?" is slightly more conversational than the kas form (the note says "Common in speech"); "Homme on eksam." shifts the focus to the exam (the note explains the word order); ta is he or she (the item gives both), and "Ta on kuueaastane" is an equally common way to give an age.
  - minor · `c03-3-06` · The translator gave "I have a very kind colleague." and remarks that üks is ambiguous here: the numeral, or the article-like "a, a certain", and that without stress the second reading is the natural one. The given "I have one very kind colleague." takes the numeral reading, which is valid, so nothing is wrong. But this is the card that introduces the number 1, its gap is üks with the hint "one", and unit 1 told the learner that Estonian has no word for a (`d01-03`). The first numeral is met in a sentence where a native hears it as "a".
  - judgement · `c03-3-07` · The translator calls "Üks ja üks on kaks." correct and said by natives and names "Üks pluss üks on kaks" as the more usual wording for arithmetic. pluss is not a word of units 1 to 3.
  - judgement · `c03-3-08` · The translator calls "Mul on number kolm." fine but a little bare on its own; it needs a context such as a queue ticket or a shirt number. The note supplies one ("your number on a team list or in a line") and the club setting fits it.
- **English-speaker fit.** Checked notes, `en`, `cloze`, `hint`, `alt`, tags, lesson order and situation for the seven new items and the eleven changed notes. Every cloze word occurs exactly once in its `et`. All tags exist in `tags.json`; the two mul on chunks carry `g:olema-present` and not the unit 9 tag, which keeps unit 9 grammar out of unit 3's tag list. Live items per lesson: u03-1 13, u03-2 13, u03-3 13. The notes are correct and start from zero: mul on is glossed and deferred to unit 9 the same way `u01-3-03` defers ma ei ole to unit 4, "aasta (year) becomes aastat" links the triple of `c03-3-02` to the word on the card, and `c03-3-11` names where its parts come from. No leftover reference to another learner or another source language. Grading was run against the real `grade` and `answersFor` of `src/domain/grading.ts` (which calls `clozeWordIn`) with a throwaway script, items read from `content/unit-03.json`.
  - Gaps: `c03-3-06` takes üks, and uks, kaks and üht return `wrong`. `c03-3-07` takes kaks; kolm and üks return `wrong`. `c03-3-08` takes kolm; kolme, neli and kulm return `wrong`. `c03-3-09` takes neli; viis returns `wrong`. `c03-3-10` takes null; nul and neli return `wrong`. `c03-3-11` takes kanadalane; ameeriklane returns `wrong`, kanadlane `almost`. `c03-3-12` takes inglane; šotlane returns `wrong`. No hint cues a word its gap rejects: each hint is the plain English of the gap word ("one", "two", "three", "four", "zero", "a Canadian", "an English person"), and in the two sentences with two nationalities the prompt fixes which one stands where.
  - Long and short pronouns: "Minul on üks väga lahke kolleeg.", "Minul on number kolm." and "Mu number on viis neli null üheksa." return `ok`, as do all four ma / mina and sa / sina combinations of `c03-3-11`. Every `alt` has the same word count as its `et`, so in the gap it adds the same word again and does no harm. mu and minul are not taught in units 1 to 3; the `alt` lines only accept them.
  - What the full-phrase modes reject, correctly: "Mul on väga lahke kolleeg." (the number is the point), "Ma olen number kolm.", "Kas te olete ameeriklane? Ei, ma olen kanadalane." (the prompt says "to a friend"), the two nationalities swapped in `c03-3-11` and in `c03-3-12`, "Minu number on 5409." and "Minu telefoninumber on viis neli null üheksa.".
  - minor · `c03-3-06`, `c03-3-07`, `c03-3-09`, `c03-3-10` · In the full-phrase modes a wrong number can come back as `almost`, because these sentences are 12 or more characters long and get two edits of typo slack: "Minu number on viis neli null kaheksa." (kaheksa for üheksa), "Kes on number null?" (null for neli), "Kaks ja üks on kaks.", "Üks ja kaks on kaks." and "Mul on kaks väga lahke kolleeg." all return `almost`, which is rated Hard and counts half. The neighbour `c03-3-02` and the removed `u05-1-02` are `strict`; none of the new number items is. The gap is not affected (a gap word under 8 letters gets no slack).
  - minor · `c03-3-11` · "Oled sa ameeriklane? Ei, ma olen kanadalane." and "Kas sa oled ameeriklane? Ei, olen kanadalane." return `wrong`. Lesson 1 of this unit says of the question without kas "Both are correct" and teaches the answer with the bare verb ("Jah, olen."). The prompt does not say which form is wanted; only the note calls it "a kas question". Not blocking: the unit steers to kas ("the safe choice while you learn"), and the older kas items (`u01-3-02`, `c03-1-01`) reject the verb-first form in the same way, while `c03-1-06` accepts the kas form as an `alt` in the other direction.
  - minor · `u06-2-06`, `c03-2-01`, `c03-2-06`, `c03-3-02` · Four triples repeat a form (telefoni, telefoni; kolleegi, kolleegi; kodu, kodu, kodu; aasta, aasta). Nothing in units 1 to 3 says that two or all three forms can look the same, so a repeat can read as a typo. Same gap as recorded under Unit 01 and Unit 02 C9; "kodu, kodu, kodu" is the starkest case so far.
  - minor · `c03-2-06` · The note reads "A chunk. kodus = at home. Forms: kodu, kodu, kodu." The word on the card is kodus, which is none of the three forms, and the note never says that kodu is the word for home that kodus is built on. The other ten triples start with the word on the card or, for aasta, with a word the note glosses.
  - judgement · `c03-3-06`, `c03-3-07`, `c03-3-11`, `c03-3-12` · Four of the seven new cards sit outside the lesson's title ("Numbers, age and class questions") and situation (the organizer fills out a sign-up form: phone number, age, a check that everything is right). A kind colleague and a sum are not part of a form, and the two nationality questions at the end are lesson 1 and unit 2 material placed here because lessons 1 and 2 are full. `c03-3-08` and `c03-3-09` fit the club.
  - judgement · `c03-3-10` · "Minu number on viis neli null üheksa." keeps the note "Say a phone number one digit at a time", but a four-digit number is not a phone number, and the two cards before it (`c03-3-08`, `c03-3-09`) use number for a place on a list. The lesson grammar says Estonian cell phone numbers usually start with 5, which this one does. The plan allows the shorter number; whether the card should read as a phone number at all is a wording call for the owner.
- **Grep.** `grep -ri "bjarne\|german\|saksa\|hamburg" content/` hits only lines of `validation.md` that quote the command: four before this section (the across-units grep line, Unit 01 C9, and two in Unit 02 C9), and now this line. No hit in any content file.
- **Other.** Checked typos, fields against neighbours, `ids.lock.json`, the removed items, the lesson note, the shadow lines and the dialogue. The seven new items have the fields of their neighbours in the same order (`id`, `et`, `en`, then `alt` and `note` where present, `cloze`, `hint`, `tags`, `words`); none is `strict`. No typo found in the seven items or the eleven notes. The lock diff adds the seven ids `c03-3-06` to `c03-3-12` after `c03-3-05` and removes or changes no line. `u05-1-01`, `u05-1-02` and `c03-3-01` are still in u03-3 with their ids and all their fields, each with `removed: true`, and each replacement stands right after the item it replaces. `pnpm content:check` prints "content ok: 12 units". The kus and kuus length note that went with `u05-1-02` is still taught by the u03-2 sound note and its first pair. The u03-3 grammar note is not contradicted: its table lists 0 to 10, its example "viis kaks null …" is only an example, and it does not mention mul on, which the two item notes cover. The dialogue is unchanged and its phone number uses only numbers that live items teach. The count below adds up the sub-bullets marked minor or judgement in this section.
  - judgement · u03-3 shadow line 1 · "Mis su telefoninumber on? Viis kaks null kuus." was the start of the phone number of the removed `c03-3-01`. The only live phone number is now "viis neli null üheksa" (`c03-3-10`), so the learner shadows a number that is on no card. Every word in the line is taught and nothing is contradicted; whether the line should follow the new number is for the owner (a change would need new audio).
- Count: 0 blocking, 5 minor, 7 judgement.

## Unit 04 · What I do every day

### Morphology

- minor · `c04-3-08` · same: "aeglasemalt" against `words` "aeglane".

### Sequencing

- minor · `d04-07` (also shadow and dialogue) · "Me läheme välja." välja is a where-to adverb; koju, siia and sisse get a note, välja none.

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `u03-4-05` · note says mida is the what from Mida see tähendab? but not why mida and not mis (explained only in unit 6).
- minor · `c04-1-03` · hint "live (polite)" drops the "several" reading the `en` gives.
- minor · `c04-2-02`, `d04-06`, `u03-5-01` · not strict (e.g. `Ta pole kodus.`), while 29 other items in the unit are.
- minor · `c04-1-01` … `c04-1-07` · the note teaches "Elan siin" (pronoun dropped), no item accepts it.
- minor · `u04-1` vs `u05-1` · "stem" is the verb minus -ma here, "stem form" is the noun genitive in unit 5; never set apart.
- judgement · `u04-dialogue` · Katrin says she's going out, both say "Bye!", next line she introduces Maria at the flat. Scene continuity unclear.

### Back-translation

- minor · `c04-3-03`, `c04-3-05`, `u03-4-05` · "Palun istuge." / "Palun oodake siin." / "Mida te õpite?" labelled "(polite)" only, while `c04-3-02`, `c04-3-07` in the same lesson say "(polite, or to several)".
- minor · `u04-dialogue` lines 5–9 · Katrin leaves ("Ma lähen nüüd välja … Tšau!"), then in line 9 is back introducing Maria with nothing marking the time jump.
- judgement · `u04-dialogue` line 10 · ET "Tere, Maria! Tulge sisse. Palun istuge." · said to Maria alone (Katrin lives there), so it is formal "you" to a peer, and Maria answers with sa in line 11. Whether that register shift is natural is a human call.

### Verbatim

- rerun 2026-09-30 · open web: 8 of 9 dialogue lines and 10 of 11 items and shadows searched. The note sentences (36 of 8+ words) and the last two strings were checked only through Marginalia search and 6-word runs against fetched Wikipedia, Wikibooks, Omniglot, Keeleklikk, Keeletee, Lingvist, Speakly and other pages. No live search for the notes.
- minor · `c04-2-03` · "Ta ei räägi inglise keelt" the whole 5-word item is an example sentence on Talkpal's page on negative sentences ("Ta ei räägi inglise keelt (They don't speak English)"). An everyday stock sentence, one word over the ~4-word exception, nothing else on the page is shared · https://talkpal.ai/grammar/negative-sentences-in-estonian-grammar/
- C8 2026-10-01 · open web: complete · searched live: 54 of 54 note sentences of 8+ words (this pass's split also counts the goal, the three situations, the item notes and the two conjugation rows, so the total is higher than the 36 above), 11 of 11 items and shadows of 5+ words, 9 of 9 dialogue lines of 4+ words, each as one or two exact runs of 4 to 16 words. Engines: Seznam with quoted phrases for all 54 notes and 3 of the items (it honours quotes and says so when nothing is found, a known phrase returned hits as a control every 12 queries, then it showed a CAPTCHA); Naver web search for all 74 strings (shows snippets; every query returned a normal result or no-result page, and a known Estonian phrase returned exact hits as a control during the notes run; it treats quotes loosely, most of all for English, so for the notes it is weaker evidence than Seznam). Not usable: WebSearch (session budget of 200 already spent, 0 queries run), WebFetch (session limit reached after 5 calls), DuckDuckGo, Brave, Mojeek, Yandex, Ecosia, Qwant and Startpage (CAPTCHA, 403 or 429), Bing (returned empty or unrelated results for control phrases, so its answers were discarded), Marginalia API (rate-limited, 9 notes answered, no hit). Pages fetched and checked for every item, alt, shadow and dialogue line (5-word runs) and every note (6-word runs): Talkpal (negative sentences, present tense, imperative sentences, minema vs tulema in English and Korean, daily expressions, perfect vs imperfect, the A2 vocabulary page), mylanguages.org (phrases, negation, verbs), Loecsen Estonian vocabulary, Cooljugator (tulema, tegema, minema), five Wordwall resources, Lingvist's grammar introduction, book2 lesson 100 (EN–ET and KO–ET), en.wikibooks Estonian/Verbs, Wikipedia "Estonian grammar", the Wiktionary Estonian frequency list, freemorn.com and one GitHub gist word list. Dismissed: the two rows of verb forms in the lesson 2 note (ma lähen … nad lähevad on a Talkpal page, ma teen … nad teevad on a Wordwall exercise) are conjugation paradigms, facts of the language and not authored text; "Kus sa elad? Where do you live?" on Lingvist and "Kas sa tuled ka" inside a longer Talkpal sentence are stock phrases under 5 words. Could not be read: a Slideshare deck on rääkima and oskama, three Scribd documents, Quizlet sets (403), 50languages.com (403) and two PDFs (hm.ee, arhiiv.eki.ee) that came up for item and dialogue queries without the phrase in the snippet. Result: 1 new match above (minor), no blocking match.

### C9

- C9b 2026-10-02 · scope: `c04-1-08`, `c04-1-09`, `c04-2-05`, `c04-2-06`, `c04-3-10`, `c04-3-11`, `c04-3-12` (new), "Forms:" triple added to the note of `c04-3-06`. Done by a session that did not write the content. The whole unit was read for context.
- **Morphology.** Read from the two saved runs, both exit 0. The plain run reports for Unit 04: 0 unknown forms, 0 unknown capitalised forms outside names.txt, 0 `words` entries that are no base form, 0 `words` entries no form of the item can have, 0 triples that differ from Vabamorf. The capitalised forms it lists are Lucas (in names.txt, three times: `c04-3-10`, its `alt` and the dialogue), Indiast and Maria. The run with `--forms-units 04-04` adds "nouns without a "Forms:" triple in their first live item: 0" for Unit 04 and is otherwise the same; its summary line counts 84 triples checked, 0 that differ, 6 removed items skipped and nothing failing. Checked by hand as well: ärkab, töötab, lähevad and tulge carry the endings the unit teaches; ei ole and ei tea are the forms without the person ending; tutvuge is the -ge command of tutvuma (stem tutvu-); vale number and kõik valmis stand in the nominative after mul on, which is right; minul, tema, nemad, meie and pole in the `alt` lines are correct long or short forms. The triple "buss, bussi, bussi" is the correct nominative, genitive and partitive singular, and `c04-3-06` is the first live item in units 1 to 4 that uses buss. The other nouns of the new items have their triple earlier (number in `c03-3-08`, hispaanlane in `c03-1-03`). The `words` of the seven items are base forms, complete, with nothing extra: mul as mina, ta as tema, nad as nemad, me as meie, on and ole as olema, lähevad as minema, tea as teadma; the name Lucas is left out, as Ahmed is in `c03-2-01`. No finding.
- **Sequencing.** Checked the seven phrases against units 1 to 4 of `curriculum.md`, the order in `sequence.md` and `content/unit-01.json` to `unit-03.json`. `c04-1-08`: ta on (`u01-6-03`), tubli (`u01-4-01`, unit 2), ärkama and vara (`u03-5-01`, earlier in this lesson), ja (`c02-1-06`), töötab (`c04-1-05`); the -b ending is this lesson's grammar. `c04-1-09`: vabandust (`u01-2-01`), vale (`c03-3-04`), number (`c03-3-08`), and mul on (having, unit 9 in the curriculum); the note says "A chunk", glosses mul on as I have and names unit 9, as `c03-3-06` and `c03-3-08` did in unit 3. `c04-2-05`: see on (`c02-1-04`), vale and õige (`c03-3-04`, `c03-3-03`), ei ole (chunk in `u01-3-03`, explained by this lesson's grammar note), pole in the `alt` (`c04-2-02`). `c04-2-06`: kuhu (`d05-05`, earlier in this lesson), nad (`u01-6-06`) with -vad (`u03-4-04`), lähevad (the minema row of this lesson's grammar note), me (`u01-6-04`), ei tea (`u01-4-06`, first card of the lesson). `c04-3-10`: see on plus a name (`c02-1-04`), hispaanlane (`c03-1-03`), tutvuma (`c02-2-05`, as the fixed phrase Meeldiv tutvuda), and the -ge command of this lesson's grammar note; the note gives the literal meaning and links the form to the unit 2 phrase. `c04-3-11`: selge (`c03-3-05`), tulge sisse (`c04-3-02`). `c04-3-12`: tule siia (`c04-3-01`), kõik (`c03-3-05`), valmis (`c02-3-01`), and mul on again marked "A chunk" with unit 9 named. Each new card stands at the end of its lesson, after every card it builds on. No grammar tag of a later unit is used: the two mul on chunks carry `g:olema-present`, the way unit 3 tags them. The triple carries no case names. `--shape` flags no live item, shows 13 live items in each of the three lessons and 0 single-use lemmas for units 2, 3 and 4 (before: 2, 5 and 5). No finding.
- **Back-translation.** Compared the 39 blind translations with `en` of the 39 live items. All 39 match in meaning and register, including the seven new items: "He/She is hard-working: he/she wakes up early and works.", "Sorry, I have the wrong number.", "That's not wrong, it's right.", "Where are they going? We don't know.", "Meet Lucas. He's Spanish." (the course has "Let me introduce you: this is Lucas." and gives the literal "get acquainted!" in the note), "All right, come in!" (the course has "Got it") and "Come here, I've got everything ready.". The translator found no spelling or grammar error in any line. Remarks carried over without a finding: tubli has no single English match and is also the standard word of praise (the hint gives "hard-working, doing well" and the note points to the unit 2 praise); `c04-1-08` is called correct and "a little textbook-like"; vale can also mean false, so "That's not false, it's true" is a possible reading of `c04-2-05`, with wrong and right as the default; "Mul on kõik valmis" can also be read as "I'm all done"; hispaanlane is a noun, a Spaniard; "works at home" came back for `c04-1-05` and the translator calls "works from home" equally good; "Ma tulen kohe." came back as "I'm coming right away", with "I'll be right there" as the idiomatic English, where the course adds "Just a moment!"; "Mida sa teed?" and "Me läheme välja." each have a second reading the course does not list; "Räägi aeglasemalt, palun." is right for a friend and the item says so.
  - judgement · `c04-1-09` · The translator calls "Vabandust, mul on vale number." understandable and correct, and remarks that on the phone this phrase is usually said by the other side ("Teil on vale number") and that a caller would as often say "Vabandust, valisin vale numbri", with medium confidence that it is worth changing. valisin is a past form and not a word of units 1 to 4.
  - judgement · `c04-3-10` · The translator calls Tutvuge correct and in use for introducing people and names "Saage tuttavaks" as the more common everyday formula. Neither word of that formula is taught in units 1 to 4, while Tutvuge reuses the verb of Meeldiv tutvuda.
- **English-speaker fit.** Checked notes, `en`, `cloze`, `hint`, `alt`, `strict`, tags and lesson fit for the seven new items and the changed note. Every cloze word occurs exactly once in its `et`. All tags exist in `tags.json`. Live items per lesson: u04-1 13, u04-2 13, u04-3 13. The notes are in English, correct and start from zero: mul on is glossed and deferred to unit 9, tubli and selge are tied to the cards that introduced them, Tutvuge gets its literal meaning, and `c04-2-06` restates that the form after ei is the same for every person. "no-form" in the note of `c04-2-05` is a term no other note of units 1 to 4 uses; the lesson says "saying no" and the meaning is plain. The hint "get acquainted! (polite)" of `c04-3-10` leaves out the "several" its `en` gives, the pattern of the other -ge hints in this lesson and already recorded for `c04-1-03` above. No leftover reference to another learner or another source language. Grading was run against the real `grade` and `answersFor` of `src/domain/grading.ts` with a throwaway script, items read from `content/unit-04.json`. Every `et` and every `alt` of all 39 live items returns `ok` in the full-phrase modes, and every cloze word returns `ok` in its gap.
  - Gaps: `c04-1-08` takes tubli; lahke, hea and tublid return `wrong`. `c04-1-09` takes vale; õige and vali return `wrong`. `c04-2-05` takes ole; pole, on and olen return `wrong`, which is right because ei stays visible in front of the gap. `c04-2-06` takes Kuhu; kus and kust return `wrong`. `c04-3-10` takes Tutvuge; tulge, tutvu and tutvuda return `wrong`. `c04-3-11` takes Selge; jah, hästi and valmis return `wrong`. `c04-3-12` takes kõik; kõike and koik return `wrong`. No hint cues a word its gap rejects: "hard-working, doing well", "wrong", "be (after ei)", "where to", "get acquainted! (polite)", "got it (literally: clear)" and "everything" each point at one taught word, and "where to" keeps kuhu apart from kus. The `alt` of `c04-2-05` has one word fewer than its `et`, so the gap also accepts the whole sentence "See pole vale, see on õige."; nobody types that into a gap and it does no harm. The other `alt` lines have the word count of their `et` and add the same gap word again.
  - Long and short forms: all four ta / tema combinations of `c04-1-08`, "Vabandust, minul on vale number.", "See pole vale, see on õige.", all four nad / nemad and me / meie combinations of `c04-2-06`, "Tutvuge, see on Lucas. Tema on hispaanlane." and "Tule siia, minul on kõik valmis." return `ok`. `c04-3-11` has no word with a second form. minul is not taught in units 1 to 4; the `alt` lines only accept it.
  - What the full-phrase modes reject, correctly: "Vabandust, mul on õige number.", "Vabandust, ma olen vale number.", "See ei ole õige, see on vale.", "See ei on vale, see on õige.", "Kuhu nad läheb? Me ei tea.", "Kuhu sa lähed? Me ei tea.", "Tutvu, see on Lucas. Ta on hispaanlane." (the prompt says "to several, or polite"), "Tutvuge, see on Lucas. Ta on eestlane.", "Selge, tulge siia!", "Tulge sisse!" without Selge, "Tule sisse, mul on kõik valmis." and "Tule siia, kõik on valmis.". `c04-2-05` and `c04-3-10` are `strict`, so "oige" for õige and "hispanlane" also return `wrong`, as in the strict neighbours.
  - minor · `c04-1-08`, `c04-2-06`, `c04-3-11`, `c04-3-12`, `c04-1-09` · These five are not `strict`, and at 12 or more characters they get two edits of typo slack in the full-phrase modes, so the mistakes the unit teaches against come back as `almost` (rated Hard, counts half): "Te on tubli, te ärkab vara ja töötab." and "Ta on tubli, ta ärkab vara ja töötan." (`c04-1-08`); "Kus nad lähevad? Me ei tea.", "Kuhu nad lähevad? Ma ei tea.", "Kuhu nad lähevad? Me ei teame." and "Kuhu nad lähed? Me ei tea." (`c04-2-06`); "Selge, tule sisse!" (`c04-3-11`, prompt "polite, or to several"); "Tulge siia, mul on kõik valmis." and "Tule siin, mul on kõik valmis." (`c04-3-12`, prompt "to a friend"); "Vabandust, mul on vale numbri." (`c04-1-09`). The older cards for the same points are `strict` (`c04-1-05`, `d05-05`, `u01-4-06`, `c04-3-01`, `c04-3-02`), as are 29 of the 32 items the unit had before. The gaps are not affected (a gap word under 8 letters gets no slack). Same kind of gap as the earlier minor on `c04-2-02`, `d04-06`, `u03-5-01`.
  - minor · `c04-1-08` · "Ta on tubli, ärkab vara ja töötab." returns `wrong`. The `en` names the person once ("He / She is hard-working, wakes up early and works."), so a learner who builds the sentence from the English leaves the second ta out, and this lesson's grammar note says the pronoun is often dropped. The Estonian repeats ta and the four `alt` lines all keep both pronouns. Related to the earlier minor on `c04-1-01` … `c04-1-07`; here the prompt itself points to the rejected form.
  - minor · `c04-3-06` · The triple "buss, bussi, bussi" repeats a form. Nothing in units 1 to 4 says that two of the three forms can look the same, so the repeat can read as a typo. Same gap as recorded under Unit 01, Unit 02 and Unit 03 C9.
  - judgement · `c04-1-09` · The card sits outside its lesson. u04-1 is "I live, you work: verb endings" at breakfast with a new roommate, every other card of the lesson carries `g:verb-present-regular`, and this one has no verb but on and is about a wrong phone number. It reuses vale from unit 3, which the shape report counted as single-use before. `c04-2-05` is also outside its lesson's situation (a day off) but sits on that lesson's grammar, ei ole; the other five new cards fit their lessons.
- **Grep.** `grep -ri "bjarne\|german\|saksa\|hamburg" content/` hits only lines of `validation.md` that quote the command: six other lines (Unit 01 C9, two in Unit 02 C9, Unit 03 C9 and two in later units), and now this line. No hit in any content file.
- **Other.** Checked typos, fields against neighbours, `ids.lock.json`, the shadow lines and the dialogue. The seven new items have the fields of their neighbours in the same order (`id`, `et`, `en`, then `alt` and `note` where present, `cloze`, `hint`, `strict` where present, `tags`, `words`). No typo found in the seven items or in the changed note. The lock diff against main adds the seven ids `c04-1-08`, `c04-1-09`, `c04-2-05`, `c04-2-06`, `c04-3-10`, `c04-3-11`, `c04-3-12`, each after the last id of its lesson's `c04` block, and removes or changes no line; `--shape` reports "ids not in the lock 0" and "flagged 0". Unit 04 has no removed item, and 39 live items, 13 per lesson. The grammar notes, shadow lines and dialogue are unchanged by the diff and nothing new contradicts them: the lesson 2 note already derives ei ole and pole, the lesson 3 note already names -ge commands, and Lucas is the flatmate of the dialogue, which says nothing about where he is from. The count below adds up the sub-bullets marked minor or judgement in this section.
- Count: 0 blocking, 3 minor, 3 judgement.
- rerun 2026-10-02 · scope: the `alt` of `c04-1-08`, changed after the first pass. Done by a session that wrote neither the content nor the first pass. `git diff HEAD~1 HEAD -- content/unit-04.json` shows one hunk inside `c04-1-08`: the `alt` list gains "Ta on tubli, ärkab vara ja töötab." and "Tema on tubli, ärkab vara ja töötab." (and the comma after the line before them), nothing else; `src/generated/content.ts` carries the same two lines. `check.py --forms-units 04-04` exits 0 on the final file; the Unit 04 block reports 0 unknown forms, 0 unknown capitalised forms outside names.txt, 0 `words` entries that are no base form, 0 `words` entries no form of the item can have, 0 triples that differ from Vabamorf and 0 nouns without a "Forms:" triple in their first live item, so the two new strings pass. The grep `grep -ri "bjarne\|german\|saksa\|hamburg" content/` hits only lines of `validation.md` that quote the command (seven before this one: Unit 01 C9, two in Unit 02 C9, Unit 03 C9, Unit 04 C9 and two in later units), no content file. Grading was run against the real `grade` and `answersFor` of `src/domain/grading.ts` with a throwaway script, items read from `content/unit-04.json`.
  - Full phrase (produce, dictate and tiles take the same list): `et` and all five `alt` lines return `ok`, as do the two new lines without the final full stop. Still `wrong`: "Ta on lahke, ärkab vara ja töötab.", "Ta on tubli, ärkab ja töötab.", "On tubli, ärkab vara ja töötab.", "Ta on tubli, ärkab vara ja ta töötab.", "Ta on tubli, ma ärkan vara ja töötan." and "Ta on tubli, ärkavad vara ja töötab.".
  - Gap: the accepted list is now "tubli" (once from `cloze`, three times from the `alt` lines with the word count of `et`) plus the two new sentences whole, because they have seven words against eight in `et` and `clozeWordIn` falls back to the sentence. "tubli" returns `ok`. tublid, tubl, tuubli, lahke, hea, hästi, töökas, "väga tubli", vara, ärkab and ta return `wrong`, so no wrong word is accepted. The gap takes the two short sentences only when the learner types the whole sentence into it, which nobody will; a sentence with one slip ("Ta on tublid, ärkab vara ja töötab.") then returns `almost`, since a target of 8 or more letters gets one edit in a gap. The full `et` typed into the gap returns `wrong`, as before.
  - Hint: "hard-working, doing well" cues only tubli among the words of units 1 to 4. lahke (kind) and hea (good) do not fit it, and hästi (well) cannot stand after "Ta on". The change does not touch the hint, and the hint cues nothing the gap rejects.
  - Not new: an `alt` with a different word count than its `et` exists on eight other items of the course, six of them with a gap (`c02-2-09`, `c03-1-06`, `c04-2-02`, `c04-2-05`, `c09-2-10`, `c09-2-11`; without a gap `u01-2-08`, `u01-2-09`). Each of the six gaps accepts its whole `alt` sentence in the same way. The first pass recorded this for `c04-2-05`, and the Unit 02 rerun for `c02-2-09`.
  - The two new sentences are correct Estonian. One subject with three predicates in a row, a comma between the first two and ja before the last, is the standard way to write it, and it is how the `en` is built. Every word is on the card already (tubli unit 2, ärkab, vara and töötab this lesson), "Tema on tubli, …" is the same sentence with the long pronoun the first three `alt` lines accept, and `words` needs no change. No naturalness doubt: the version without the second ta is at least as usual as the `et`.
  - The first pass's minor finding on `c04-1-08` ("Ta on tubli, ärkab vara ja töötab." returns `wrong`) is resolved: the sentence a learner builds from the English now returns `ok`, with ta or tema.
  - Carried over, no new finding: the item is still not `strict`, so the first pass's minor on typo slack (`c04-1-08` and four others) now also covers the short form. "Ta on tubli, ärkan vara ja töötab.", "Ta on tubli, ärkab vara ja töötan." and "Te on tubli, ärkab vara ja töötab." returned `wrong` before the change and return `almost` now, the same kind of result that finding lists for the long form.
  - Rerun count: 0 blocking, 0 minor, 0 judgement.
- rerun 2026-10-02 · scope: `strict` on `c04-1-08`, `c04-2-06`, `c04-3-11` and `c04-3-12`, added after the first pass and the rerun above. Done by a session that wrote neither the content nor the two earlier passes. `git diff HEAD~1 HEAD -- content/unit-04.json` shows four hunks of one added line each, `"strict": true` between `hint` and `tags` of those four items, the place the field has in the strict neighbours; no line is removed or changed (numstat 4 added, 0 removed). `src/generated/content.ts` gains the same four lines and nothing else, and its 39 unit 4 items equal the JSON field by field. The unit now has 35 strict items of 39 live ones; not strict are `u03-5-01`, `c04-2-02`, `d04-06` and `c04-1-09`. `check.py --forms-units 04-04` exits 0; the Unit 04 block reports 0 unknown forms, 0 unknown capitalised forms outside names.txt (Lucas three times, in names.txt; Indiast and Maria known names), 0 `words` entries that are no base form, 0 `words` entries no form of the item can have, 0 triples that differ from Vabamorf and 0 nouns without a "Forms:" triple in their first live item. The grep `grep -ri "bjarne\|german\|saksa\|hamburg" content/` hits only lines of `validation.md` that quote the command (eight before this one: Unit 01 C9, two in Unit 02 C9, Unit 03 C9, two in Unit 04 C9 and two in later units), no content file. Grading was run against the real `grade` and `answersFor` of `src/domain/grading.ts` with a throwaway script, items read from `content/unit-04.json`; each answer was also graded against a copy of the item without `strict`, to see what the flag changes.
  - Full phrase (produce, dictate and tiles take the same list): `et` and every `alt` of the four items return `ok`, 13 strings in all (six for `c04-1-08`, four for `c04-2-06`, one for `c04-3-11`, two for `c04-3-12`). So do `et`, every `alt` and the gap word of all 39 live items.
  - The mistakes the first pass listed as `almost` now return `wrong`: "Te on tubli, te ärkab vara ja töötab." and "Ta on tubli, ta ärkab vara ja töötan." (`c04-1-08`), with the three short-form ones of the rerun above ("Ta on tubli, ärkan vara ja töötab.", "Ta on tubli, ärkab vara ja töötan.", "Te on tubli, ärkab vara ja töötab."); "Kus nad lähevad? Me ei tea.", "Kuhu nad lähevad? Ma ei tea.", "Kuhu nad lähevad? Me ei teame." and "Kuhu nad lähed? Me ei tea." (`c04-2-06`); "Selge, tule sisse!" (`c04-3-11`); "Tulge siia, mul on kõik valmis." and "Tule siin, mul on kõik valmis." (`c04-3-12`). More of the same kind, `almost` without the flag and `wrong` with it: "Ta on tubli, ta ärkad vara ja töötab.", "Sa on tubli, sa ärkab vara ja töötab.", "Ta olen tubli, ta ärkab vara ja töötab.", "Kust nad lähevad? Me ei tea.", "Kuhu nad lähevad? Te ei tea.", "Kuhu nad lähevad? Me ei tean.", "Selge, tulete sisse!", "Tule siia, sul on kõik valmis.", "Tule siia, mul olen kõik valmis." and "Tulen siia, mul on kõik valmis.". What was `wrong` before stays `wrong` ("Kuhu nad läheb? Me ei tea.", "Kuhu sa lähed? Me ei tea.", "Selge, tulge siia!", "Tulge sisse!" without Selge, "Tule sisse, mul on kõik valmis.", "Tule siia, kõik on valmis."). No answer moved from `wrong` to anything else.
  - Punctuation, capitalisation and spacing still return `ok`, with or without the flag: no punctuation at all, all capitals, extra spaces, a missing space after the comma or the question mark, a full stop or exclamation mark in place of the comma ("Selge. Tulge sisse.", "Tule siia! Mul on kõik valmis."), a comma in place of the question mark ("Kuhu nad lähevad, me ei tea."), a semicolon, hyphen or en dash in place of the comma, and ä, ö or õ typed as letter plus combining mark. `norm` runs before the comparison, so `strict` does not touch any of this. Two words written as one or one word split in two ("Tulesiia", "val mis") count as an edit and return `wrong` now, as on every strict item.
  - A plain typo or a missing diacritic returned `almost` before and returns `wrong` now: "arkab" for ärkab, "tootab" for töötab, "tubbli", "vaar", "lahevad", "lähevd", "tae" for tea, "Kuhhu", "sise" for sisse, "Slege", "koik" for kõik, "valmiss", "sia" for siia. That is what the older strict items for the same grammar do: `c04-3-02` returns `wrong` for "Tulge sise!" as for "Tule sisse!", `c04-3-01` for "Tule sia!" as for "Tulge siia!" and "Tule siin!", `c04-1-05` for "Ta tootab kodus." as for "Ta töötan kodus.", `d05-05` for "Kuhu sa lahed?" as for "Kus sa lähed?", `u01-4-06` for "Ma ei tae." as for "Ma ei tean.", `c04-2-05` for "oige". The four items now grade like their neighbours. At 37 characters `c04-1-08` is not the longest strict sentence of the unit (`c04-1-04` and `c04-3-10` have 40 and 41). No finding: no typo slack is what `strict` means in the contract.
  - Gaps: the single-word results are unchanged, because a gap word under 8 letters had no slack before either. `c04-1-08` takes tubli (also "Tubli", "tubli."); tublid, tubl, tuubli, lahke, hea, hästi, töökas and "väga tubli" return `wrong`. `c04-2-06` takes Kuhu (also "kuhu", "kuhu?"); kus, kust, kuhhu, kuh, kuidas and mida return `wrong`. `c04-3-11` takes Selge (also "selge,"); selg, selged, jah, hästi, valmis, tore and õige return `wrong`. `c04-3-12` takes kõik (also "Kõik"); kõike, koik, kõi, kogu and valmis return `wrong`. One result changed, in the direction of the flag: the gap of `c04-1-08` still accepts its two seven-word `alt` sentences typed whole (recorded in the rerun above), and a whole sentence with one slip ("Ta on tublid, ärkab vara ja töötab.", "Tema on tubli, ärkab vara ja töötan.") returned `almost` there and returns `wrong` now. Nothing the gaps rejected is accepted now.
  - Hints: unchanged by the diff. "hard-working, doing well" cues tubli, "where to" cues kuhu and keeps it apart from kus, "got it (literally: clear)" cues selge, "everything" cues kõik. None cues a word its gap rejects.
  - `c04-1-09`, the fifth item of the first pass's minor, is unchanged and still not `strict`, in the JSON and in the generated file. At 30 characters (28 once normalised) it keeps two edits of slack in the full-phrase modes. `et`, the `alt` with minul and the unpunctuated sentence return `ok`. `almost` (rated Hard, counts half): "Vabandust, mul on vale numbri." (the slip the first pass names), "Vabandust, mul on vale numer.", "Vabandus, mul on vale number.", "Vabandust, mul on vali number.", "Vabandust, sul on vale number." and "Vabandust, ma on vale number."; each would return `wrong` with the flag. `wrong` either way: "Vabandust, mul on vale numbrit.", "Vabandust, mul oled vale number.", "Vabandust, mul on õige number.", "Vabandust, ma olen vale number." and "Vabandust, mul ei ole vale number.". Its gap takes vale and returns `wrong` for vali, valed, õige and val. The first pass's minor stays open for this item; it carries `g:olema-present` and no verb-form tag, and is a chunk.
  - The first pass's minor on strictness is resolved for `c04-1-08`, `c04-2-06`, `c04-3-11` and `c04-3-12`: wrong person, wrong verb ending, kus for kuhu, tule for tulge and the reverse, and siin for siia return `wrong`, as on `c04-1-05`, `d05-05`, `u01-4-06`, `c04-3-01` and `c04-3-02`. It also closes what the rerun above carried over for the short form of `c04-1-08`. Open from that finding: `c04-1-09` only.
  - Rerun count: 0 blocking, 0 minor, 0 judgement.

## Unit 05 · Things, plurals and describing

### Morphology

- none

### Sequencing

- none

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `u05-2 grammar` · "the adjective follows the noun too" means "takes the same ending" but reads as word order, contradicting "before the noun" on the same page.
- minor · `u05-3 grammar` · "a pair of black shoes is mustad kingad"; it just means "black shoes".
- minor · `u06-3-01`, `u06-3-04` · `Ta on pikk.`, `Ta on noor.` not strict.
- minor · whole unit · no `alt` anywhere, e.g. `c05-1-08 Poed on täna kinni.` does not accept `Täna on poed kinni.`.
- judgement · `u05-3 sound` · "The English r … can sound like l to Estonian ears" is dubious and needs a native check.

### Back-translation

- judgement · `u05-dialogue` line 7 · ET "Ei, see on vana, aga väga soe." · given "No, it's old, but very warm." · a seller calling stock "old" is odd unless second-hand; u05-2 is a flea market but the dialogue title says "At the market stall", and in line 9 the same seller calls shoes "uued" (new).

### Verbatim

- none
- rerun 2026-09-30 · open web: 8 of 10 dialogue lines and 11 of 12 items and shadows searched. Lines 11 and 12, the shadow "Mis värvi see on? See on sinine." and all 40 note sentences were checked only against fetched Wikibooks and Omniglot pages. No live search for those.
- C8 2026-10-01 · open web: partial · no new match in what was searched. This pass extracted 50 note sentences of 8+ words (the 40 of the rerun plus the three lesson situations and the item notes), 12 distinct item, alt, cloze and shadow strings of 5+ words, and 10 dialogue lines of 4+ words. Notes: 31 of 50 searched live with WebSearch, one quoted query per sentence: all of lesson 1 (grammar, sound note, situation, item notes) and lesson 2 up to "Hold the double vowel clearly longer than a single one." Items and shadows: 0 new, still 11 of 12 from the rerun. Dialogue lines: 0 new, still 8 of 10 from the rerun. Left without a live search: 19 note sentences (lesson 2 sound note from "In väike the äi glides in one syllable" on, the lesson 2 situation, the `u06-3-01` note, all of the lesson 3 grammar note, sound note and situation, the `d03-07` note), the shadow "Mis värvi see on? See on sinine." and dialogue lines 11 and 12. Reason: the session's WebSearch budget (200 calls) ran out after the 31st query, and no other engine was usable. DuckDuckGo html and lite showed a CAPTCHA, Brave returned 429, Mojeek, Ecosia, Qwant and Yep 403, Startpage, searx.be and search.inetol.net a browser check, Yahoo 500, Google a redirect stub, and Bing answered "no results" even for a common quoted phrase, so its answers were discarded. Marginalia has no full-text phrase search. Confirmation: WebSearch returns links without snippets, so the 55 readable result pages were downloaded and compared by script against all 50 note sentences (6-word runs) and all 22 Estonian strings (5-word and 4-word runs). No shared run on any page. Pages: preply.com/en/blog (estonian-nouns, how-to-learn-estonian, estonian-words, estonian-verb-conjugation, estonian-present-tense), ling-app.com/blog/estonian-pronouns, the Lingvist basic grammar page, estonianlanguage.blogspot.com (2010, 2010/02 "to be, to have", 2010/04), nine talkpal.ai Estonian pages, ikindalikelanguages.com/learn/Estonian/4, lenguia.com/grammar/estonian b1 and b2, en.wikipedia.org Estonian_grammar, Estonian_orthography and Estonian_phonology, en.wikibooks.org Estonian/Cases_and_Pronouns, /Plural and /Adjectives, talkinestonian.com (alphabet and pronunciation, noun cases), linguashop.com (estonian-plural, estonian-adjectives), mylanguages.org (plural, pronouns, adjectives), lingualabs.com/estonian_adjectives.php, deepbaltic.com "Did You Eat the WHOLE Cake?", blog.openl.io/estonian, lingvo.info/lingvopedia/estonian, estoniajourney.com on Estonian letters, folkways.today talking phrasebook, angi581.wordpress.com Estonian phonetics, lisatravis2012.wordpress.com, elon.io Danish stops and aspiration, travelwithlanguages.com 1000 common words, a Language Log post, tipsforenglish.com on final clusters, en.wiktionary.org kott and võti, and through web.archive.org the Estonian Morphology Guide (lpcs.math.msu.su/~pentus/etmorf.htm), wiki.colanguage.com (plural-estonian, estonian-adjectives, estonian-nouns), learnestonian.org/estonian-grammar and the WordReference thread on Estonian d. Result pages that could not be read: polyglotclub.com Noun-Cases (403, not archived), estonianinstitute.com (domain expired), oneness.vu.lt lesson 6 (no answer, not archived), wiki.colanguage.com estonian-cases, genitive-case-estonian and estonian-pronunciation (login page), Quora and help.unbabel.com (403). To finish: a fresh session with search budget for the 19 notes, the one shadow and the two dialogue lines.
- C8 2026-10-01, second pass · open web: complete · no new match. Searched live on Seznam (search.seznam.cz, honours exact-phrase quotes, returns snippets), one quoted 6 to 12 word run each: the 19 remaining note sentences (20 queries, the lesson 2 situation got two), the shadow "Mis värvi see on? See on sinine." and dialogue lines 11 and 12 as whole strings. All 23 returned "nothing found". A second round of 18 shorter quoted runs (15 from the notes, 4 to 9 words, plus "Aga see kott? See on odav.", "Oi, suur ja must", "See on sinine") gave one hit above zero: "glides in one syllable" in a Cambridge phonetics PDF, a 4-word generic run, under the 6-word bar. Controls: a known Estonian and a known English phrase before, after every 10 queries and at the end, 9 pairs, all passed, no CAPTCHA or 429. Coverage check: Seznam found two long-tail Preply sentences but not two from en.wikibooks Estonian/Plural, so its index is thin on Wikibooks. To cover that, the same 23 strings went through the MediaWiki search API as exact phrases on en.wikibooks, en.wikipedia and en.wikivoyage (et.wikipedia too for the three Estonian strings): 72 searches, 0 hits, Wikibooks control found. Pages fetched to confirm: none, no result reached the match bar. A Seznam "none" is weaker than a Google "none" for small English sites.

## Unit 06 · Numbers, prices and food

### Morphology

- none

### Sequencing

- minor · `c06-1-04`, `u05-3-04`, `u05-2-06` · partitive after a number ("kolmkümmend eurot", "kaheksa eurot", "kakskümmend kaks aastat") without `g:partitive-uses`, which siblings `u05-3-01`, `u05-2-05` carry. Tag mismatch.

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `c06-2-02` · `Piima pole.` has no `alt` `Piima ei ole.` (`c04-2-02` accepts the equivalent).
- minor · `u02-3-03`, `c06-3-01` · the note says ilma is optional, yet `Suhkruta, palun.` and `Üks kohv piimata.` are not accepted.
- minor · `c06-1-03` · the hint "euro" is the gap word itself.
- minor · `c06-2-01` · `Mida te soovite?` not strict.
- minor · `u06-2 sound` · "vesi works the same way" as supi/suppi is not accurate: the stem `vee` has no middle consonant.
- judgement · `d02-04`, `d02-05`, dialogue · "For here or to go?" is American; the course is otherwise British (flat, mum, colour, bill, "take away" in u07).

### Back-translation

- minor · `u03-4-07`, `u07-1-01` · "Ma joon kohvi." / "Ma söön leiba ja juustu." · given "I'm drinking … / I'm eating …" · the lesson frames them as habits (cf. `u06-2-shadow-2` "Ma ei joo kohvi. Ma joon teed."); the English locks in the progressive.
- minor · `c06-2-02` · "Piima pole." · no `alt` "Piima ei ole.", while `c09-2-10`, `c09-2-11` accept both.

### Verbatim

- none
- rerun 2026-09-30 · open web: 7 of 7 dialogue lines of 4+ words and 8 of 9 items and shadows searched (c06-3-03 not). The 50 note sentences were checked only for 6-word runs against fetched Omniglot, Wikibooks, Wikipedia, Wikivoyage, Lingvist, Sõnaveeb, Keeleklikk, E nagu Eesti and Harno pages. The E nagu Eesti flipbook on FlipHTML5 was unreadable (Cloudflare, encrypted reader).
- C8 2026-10-01 · open web: complete · searched live: 70 of 70 note strings (every grammar, sound, item-note and situation sentence of 8+ words, plus 7 item notes made of two shorter sentences; five long note strings were split into two queries), 9 of 9 items and shadows of 5+ words (c06-3-03 included; no alt or cloze string reaches 5 words), 7 of 7 dialogue lines of 4+ words. Engine: Seznam (search.seznam.cz), one exact-phrase query in quotes per string, a 6 to 10 word run for notes and the whole string for Estonian, 9 to 12 seconds apart. The control phrase "Kas te räägite inglise keelt" passed all 11 times (every 10 queries and at the end), no CAPTCHA or 429. All 86 queries came back with Seznam's "nothing found" page. Five notes whose query held a hyphenated ending (-teist, -kümmend, -t or -d, -ga) were searched again without the hyphen: nothing, apart from one unrelated page for "also means by, using". Sensitivity checks: quoted "Kui palju see maksab?", "Mida te soovite", "Ma ei söö liha" and "stress is always on the first syllable" all returned exact hits, so quotes, punctuation and Estonian text work; "Tere, kuidas läheb?" returned no exact hit, so Seznam's index of Estonian pages is thin and a "nothing found" here is fair but not strong evidence. Pages fetched to confirm: the speaklanguages.com Estonian phrase index and its pages at-a-bar-or-cafe, eating-and-drinking, shopping, basic-phrases and general-conversation, checked for 5-word Estonian and 6-word note runs against every item, alt, shadow, dialogue line and note. Only "Ma ei söö liha." and "Kui palju see maksab?" appear there, both 4-word stock phrases. Could not search: nothing. Result: no new match.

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

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `u07-3 grammar` vs `u07-2-02` · "Put a noun after them in the partitive", then `Kas ma saaksin menüü?` which is not partitive; never explained.
- minor · `u07-1` title · says "da-infinitive", body says "da-form"/"ma-form"; units 10, 12 and the tag label use "infinitive". Terms never tied together.
- minor · `u07-2-01`, `u07-2-03` · tahaksin and sooviksin both taught as "I'd like", neither accepts the other.
- minor · `c07-2-02`, `u07-3-03`, `c07-1-11`, `d04-03` · not strict (e.g. `Sa ei pea ootama.`).
- minor · `u07-dialogue` line 1 · "Café Kuu" accented, while situation, title and Q1 say "cafe" and unit 8 "café". Inconsistent spelling.
- minor · `u07-dialogue` Q1 · "take away" (British) against unit 6's "to go".

### Back-translation

- judgement · `c07-3-07` (also `u07-dialogue` line 2) · ET "Kas täna on vaba laud?" · meaning matches; for a booking call "Kas teil on täna vaba laud?" may be more usual.

### Verbatim

- minor · `d02-08`, `u07-dialogue` line 7 · "Kas ma saan kaardiga maksta?" verbatim in the EKI Sõnaveeb learner phrase list and Tatoeba #2979207; a 5-word stock question · https://sonaveeb.ee/learn , https://tatoeba.org/en/sentences/show/2979207
- minor · `c07-2-08`, `u07-2` shadow 1 · "Ma ei saa praegu rääkida." is the first clause of Sõnaveeb's "Ma ei saa praegu rääkida, ma helistan tagasi."; ours ends there (followed by "Ma pean töötama." in the shadow line) · https://sonaveeb.ee/learn
- minor · `c07-2-06` · "Ma ei saa täna tulla." is a clause inside "Asi on selles, et ma ei saa täna tulla." in a LearningApps phone-call exercise; a 5-word stock clause · https://learningapps.org/watch?v=pe7gxqn1517
- rerun 2026-09-30 · open web: 6 of 10 dialogue lines and 9 of 24 items searched. The other 20 strings and all 49 note sentences were checked for exact matches and 6-word runs against 421 fetched source files (Wikibooks, Omniglot, Wikivoyage, Keeleklikk A and B1 indexes, E nagu Eesti site, 116 LearningApps exercises, Harno A2, Lingvist, Speakly, Loecsen, eesti.pl). No live search for those.
- C8 2026-10-01 · open web: complete · searched live with Seznam (search.seznam.cz, exact phrase in quotes, 9 s apart): 65 of 65 note sentences of 8+ words (lesson notes, sound notes, item notes and situations; 74 queries, a 6–10 word run each, two or three for the longer ones), 24 of 24 item and shadow strings of 5+ words (21 distinct strings, the whole string each; no alt or cloze reaches 5 words), 10 of 10 dialogue lines of 4+ words (the whole line plus each sentence of 4+ words in it, 17 queries). 110 distinct queries, none blocked; the Estonian control phrase passed 12 of 12 times. English controls: a sentence from Wikipedia's "Estonian grammar" was found, one from Wikibooks "Estonian/Verbs" was not, and Seznam also did not return the LearningApps or Tatoeba pages already listed above, so its index is smaller than Google's and a "none" here means not in Seznam's index. All 74 note queries returned nothing. Estonian hits: `d02-08` and `c07-2-08` on sonaveeb.ee/learn (both already listed above); "Mis teie nimi on?" on phrase lists (4 words, excepted); "Kas ma pean kohe maksma" (`c07-2-03`) as the first clause of "Kas ma pean kohe maksma, kui saan inkassokirja?" in a debt-collection FAQ, dismissed because it is an everyday question on a page that is not a teaching source (https://seadusabi.ee/lp/kuidas-kontrollida-inkasso-nouet/). Pages fetched: that FAQ to confirm the wording, plus en.wikibooks.org/wiki/Estonian/Verbs and en.wikipedia.org/wiki/Estonian_grammar for the control sentences. Not searchable: nothing. Result: no new match.

## Unit 08 · My home and my town

### Morphology

- none

### Sequencing

- minor · `u08-2` grammar note · says "You met -st in unit 1 already: Ma olen Kanadast." That item (`d01-02`) was removed; the learner first meets -st in unit 2 ("Ma olen pärit Austraaliast").
- minor · `c08-2-05` (also shadow) · "Pane piim külmkappi." whole object after an imperative (unit 23), unexplained.

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- blocking · `u08-1 grammar` · "That stem form is also a case of its own, the genitive." First use of "case" with no explanation of what a case is or that Estonian has many; unit 11 ("place cases") and the tag labels build on it. docs/content.md: "explain cases from zero".
- blocking · `u08-2 grammar` · "You met -st in unit 1 already: Ma olen Kanadast." That item (`d01-02`) is removed; the learner met -st in unit 2 (`Ma olen pärit Austraaliast`).
- minor · `u08-2 grammar` · sõitma used without a gloss (explained only in u12-1).
- minor · `u08-3 sound` · "let the pitch fall": pitch unexplained.
- minor · `c08-2-02` · "café" accented, units 6 and 7 use "cafe".
- minor · `c08-2-01` · `Kust sa tuled?` not strict.

### Back-translation

- minor · `c08-3-09` · "Pood ei ole kaugel." · no `alt` "Pood pole kaugel." (pole taught in unit 4; `c04-2-02` carries the alt).
- minor · `u08-dialogue` lines 5 and 13 · Liis says the milk is in the fridge, then asks Sam to buy "leiba ja piima"; nothing says the milk is running low.
- minor · `u08-dialogue` · Liis and Sam were strangers at a hostel desk using te in unit 01; here they are friends using sa in Liis's mother's flat; Liis is also a barista in the u06 dialogue. No contradiction, but recurring names with shifting roles are worth a human look (compare the unit 09 blocking finding).

### Verbatim

- none
- rerun 2026-09-30 · open web: 12 of 12 dialogue lines and 9 of 12 items and shadows searched. The last 3 shadows and 51 of 52 note sentences went only through exact-phrase search on Wikibooks and Wiktionary plus word-run checks against fetched Wikibooks, Omniglot and Wikipedia pages. The Scribd A2 workbook was unreadable.
- C8 2026-10-01 · open web: complete · searched live: 67 of 67 note sentences of 8+ words (goal, 2 lesson titles, 3 situations, 61 grammar, sound and item-note sentences, split per sentence, so the count is higher than the 52 of the rerun), 12 of 12 items and shadows of 5+ words (no alt or cloze reaches 5 words), 12 of 12 dialogue lines of 4+ words. The English translations of items and dialogue lines are not notes and were not searched. Engines: Seznam with the phrase in quotes (honours quotes, checked with known phrases such as "Kas te räägite inglise keelt"; 102 queries, one distinctive 6 to 13 word run per note sentence and each item, shadow and dialogue line whole and per sentence, all HTTP 200, all "nothing found"); Marginalia with the same 102 quoted queries plus a second, shorter run for 57 note sentences (all 0 results except two unrelated pages, see below); Naver with the same 102 queries (does not honour quotes, so its top results, up to 10 per query, were fetched and compared by script). WebSearch gave one query (the case definition in `u08-1`, no match) and then refused: the session cap of 200 was already used up. Not usable: Google (script wall), Bing (returns unrelated results), Brave (429 and CAPTCHA), DuckDuckGo (CAPTCHA), Mojeek (CAPTCHA), Startpage and Yandex (browser check), Qwant, Ecosia, Yep and Yahoo (403 or 500), public SearXNG instances (429). A second Seznam pass with the shorter runs was refused with 429 after about 130 queries. Seznam and Marginalia have smaller indexes than Google, so "nothing found" there is good but not final evidence. Pages fetched to confirm: 768 URLs (Naver results, topic searches on Seznam and a list of likely sources), 473 with readable text, each compared against every extracted string for a shared run of 6+ words (English notes) or 5+ words (Estonian). Among them about 35 talkpal.ai pages (Estonian grammar, directions, house and apartment, going and coming, beginner word lists), 25 en.wiktionary.org entries, en.wikipedia.org pages (Estonian grammar, phonology, orthography, the case articles), enagueesti.ee/en chapters 1 to 15, estonianworld.com, lingvist.com, loecsen.com, mylanguages.org, learn101.org, storylearning.com, Omniglot, the Wikivoyage phrasebook, one 50languages lesson and two learner blogs. Could not be read: Scribd documents (login wall), PDFs (no text extraction available), and guessed addresses that returned empty or missing pages (polyglotclub.com, some en.wikibooks.org subpages). Dismissed as stock or coincidence: "Pane piim külmkappi" (3 words, in "Pane piim külmkappi tagasi." on https://talkpal.ai/vocabulary/kuum-vs-kulm-warm-vs-cold-in-estonian/ and in a wordwall.net exercise), "Ma tulen varsti tagasi" (4 words, on a talkpal.ai going-and-coming page), and for the `u08-1` sound note "open your mouth wide for a" on two pages that have nothing to do with language teaching and "and keep the tongue forward" (5 words) in an italki article on French pronunciation. Result: no new match.

## Unit 09 · Places, people and what I have

### Morphology

- none

### Sequencing

- minor · `c09-1-02`, `c09-1-03`, `c09-3-07`, `c09-3-14` · "Pane tass lauale.", "Võta võtmed laualt.", "Anna mulle see raamat, palun.", "Anna see Omarile." whole objects (unit 23); the u09-3 note stresses partitive objects and never explains these.
- minor · `u09-dialogue` line 13 (Daniel) · "Homme lähen ma talle külla." külla minema not glossed until unit 12 (`c12-1-10`).
- minor · `u09-dialogue` line 5 (Kadri) · "Sul on koer?" question by intonation only; unit 3 teaches kas and verb-first questions.

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `u09-2 grammar` · "Estonian has no verb for have" is overstated (omama exists).
- minor · `c09-3-14`, `c09-3-07` vs `c09-2-08` · Anna is a name in lesson 2 (`Annal on suur pere`) and the command "give!" in lesson 3 (`Anna see Omarile`). Confusing on the same page.
- minor · `c09-2-05`, `c09-2-12`, `c09-2-14`, `c09-3-11` · mul/sul, mulle/sulle not strict, exactly what the unit teaches; the other 37 items are strict.
- minor · `c09-1-01` · `Raamat on laual.` has no `alt` `Raamat on laua peal.`, though the note says they are the same.
- minor · `u09-3 grammar` · "object" used before unit 10 defines subject and object.
- judgement · `u09-dialogue` · Kadri and Daniel reappear; in unit 3 Daniel is a doctor from Nigeria joining Kadri's club, here they are colleagues and his parents live in Ireland. Should recurring names keep their backstory?

### Back-translation

- blocking · `u09-dialogue` lines 9–10 · ET "Aga sinu pere? Kas nad elavad Iirimaal?" / "Minu ema ja isa elavad Iirimaal, aga minu õde elab siin Tartus." · In unit 03 the same pair, Kadri and Daniel (Okafor), meet and Daniel is "pärit Nigeeriast"; `c12-1-10` also keeps Nigeria in play. A learner will read them as the same people and see a contradiction. Either rename the pair or make the backstory agree.
- minor · `c09-3-13` · ET "Helista emale!" · given "Call your mum! (to a friend)" · Estonian has no possessive and also allows "Call Mum!"; the English adds "your".

### Verbatim

- minor · `c09-3-02` · "Kas sa saad mind aidata?" verbatim on Tatoeba #4681094 and in phrasebooks; a 5-word stock request · https://tatoeba.org/en/sentences/show/4681094 , https://www.phrasen.org/ee/kas-sa-saad-mind-aidata
- minor · `c09-3-07` · "Anna mulle see raamat, palun." verbatim (with "!") as a phrasebook entry; 5 words · https://www.phrasen.org/ee/anna-mulle-see-raamat-palun
- rerun 2026-09-30 · open web: all dialogue lines, items and shadows of 5+ words, and 42 quoted queries covering the 56 note sentences, most via DuckDuckGo lite. About 14 note sentences that are mostly Estonian examples were checked offline only (Omniglot, Wikibooks, eesti.pl, 50languages). eesti.pl lesson 4 fetched: no match to line 10.

### C9 (unit 9 recycling, getting around and health, three forms)

2026-10-02 · one fresh session that saw `docs/content.md`, `curriculum.md`, `tags.json`, the unit JSON with its diff against 28805ea, units 01–08 for where a word was first taught, and an independent back-translation of the new sentences. Checked: the 11 new items `c09-1-14` to `c09-1-17`, `c09-2-15`, `c09-2-16`, `c09-3-15`, `c09-3-16`, `c09-4-01` to `c09-4-03` (sentence, English, note, `cloze`, `hint`, `alt`, `words`, tags), and the 16 "Forms:" triples added to the notes of 14 existing items (`c09-1-02`, `c09-1-04`, `c09-1-05`, `c09-1-08`, `c09-1-10`, `c09-1-11`, `c09-1-12`, `c09-2-01`, `c09-2-02`, `c09-2-08`, `c09-2-09`, `c09-2-12`, `c09-2-14`, `c09-3-12`) and of the new `c09-4-02`. Coverage and Verbatim were not part of this run.

Morphology

- none · `check.py` and `check.py --forms-units 09-09` both exit 0. Unit 9 block: 0 unknown forms, 0 `words` entries that are not a base form, 0 triples that differ from Vabamorf, 0 nouns without a triple in their first live item; the only unknown capitalised forms are the names Omarile and Pontu, both in names.txt. Read by hand as well: all 16 triples are right (tass, tassi, tassi · töö, töö, tööd · turg, turu, turgu · pidu, peo, pidu · koer, koera, koera · lemmikloom, lemmiklooma, lemmiklooma · pere, pere, peret · maa, maa, maad · pliiats, pliiatsi, pliiatsit · tervis, tervise, tervist · pilt, pildi, pilti · sein, seina, seina · kontsert, kontserdi, kontserti · koosolek, koosoleku, koosolekut · küsimus, küsimuse, küsimust · rohi, rohu, rohtu), and so are the forms the new notes state (tool, tooli, toolilt · nurk, nurga · aed, aia, aias · arst, arsti · vannituba, vannitoa · apteeki as the short into form) and the alt of `c09-2-16`.

Sequencing

- minor · `c09-1-14`, `c09-3-16` · "Võta oma jope toolilt.", "Anna mulle oma telefoninumber." oma in place of sinu is unit 22 material (one's own, `g-reflexive-ise`). Before this the course has only the chunk minu oma (`u06-2-05` in unit 8). Both notes gloss the word, so it is marked, but `c09-1-14` says only "oma = your own": nothing tells the learner that oma follows the subject and would mean my own after ma. `c09-3-16` comes closer with "the number of the person who gives it".
- minor · `c09-1-14`, `c09-3-16` · jope and telefoninumber are whole objects in the base form after a command (unit 23, `g-total-partial-object`). No note explains it, and the u09-3 grammar stresses partitive objects. The same pattern is already in use without a note since `c08-2-05` "Pane piim külmkappi.", and the learner only has to produce the base form.
- Tags: none. Every tag on the 11 new items exists in `tags.json` and fits what the sentence shows. The ma-form after minema in `c09-4-02` is taught in u07-4, the partitive object in unit 6, the short into form in unit 8; ostma and rohi are new words and the note glosses both.

Back-translation

- none · all 11 independent translations agree with the given English. Wording differences only: `c09-3-15` names the café before the city center, `c09-2-15` has no difference at all, `c09-4-03` adds that kinni can also be read as locked.

English-speaker fit

- none for leftovers · the grep from `docs/content.md`, run over `content/`, prints nothing.
- minor · `c09-1-16` · "Pank on nurga peal." The note says "On the corner is nurga peal", right after the u09-1 grammar told the learner that the one-word form with -l "is the usual way to say it". "Pank on nurgal." is correct as well; the note reads as if it were not, and the item has no `alt` for it.
- minor · `c09-1-17` · note "The ending -l only says on." The same lesson's table gives -l as "on, at", and lesson 2 uses it for having. Meant is that -l does not cover under; the wording says more than that.
- minor · `c09-2-16`, `c09-4-02` · not `strict`, though the cloze is the taught form: juures is a place word like peal and all, which are strict in `c09-1-16` and `c09-1-17`; rohtu is a partitive like autot and aega, which are strict in `c09-2-10` and `c09-2-11`. `c09-4-01` (cloze apteek, plain vocabulary) fits the pattern of the other non-strict items.
- minor · `u09-4`, items `c09-4-01` to `c09-4-03` · the lesson is titled "More -l and -le", its grammar opens with "No new ending in this lesson. The ones from lessons 1 to 3 meet new words", and its situation never mentions a pharmacy or a bathroom door. None of the three new items shows an outer ending or mul on, so the lesson frame does not announce them.

Naturalness

- none

Blocking: 0

## Unit 10 · Likes, feelings and the weather

### Morphology

- none

### Sequencing

- minor · `u10-dialogue` line 13 (Kertu) · "Siis me võime koos jalutama minna." verb third, against the V2 rule from unit 3 that u10-1 restates. Acceptable colloquially but contradicts the notes ("Siis võime me …").
- minor · `u10-dialogue` line 2 (Mateo) · "Mitte eriti hästi." mitte not taught, not marked as a set phrase.
- minor · `c10-3-15` (also shadow) · "Pane müts pähe!" whole object (unit 23), same note gap.
- minor · `c10-3-03`, `c10-3-04` · "Väljas on külm.", "Täna on soe." tagged `g:feelings-states` but are weather sentences; the feelings pattern is "Mul on külm". Arguable tag mismatch.

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `c10-2-01` … `c10-2-14` (except `c10-2-09`, `c10-2-11`), `c10-3-11` · Mul/sul/Mulle items not strict.
- minor · `c10-1-01`, `c10-3-05`, `c10-3-06` · the note says "Word order is free", yet `Kohv meeldib mulle.`, `Vihma sajab.`, `Lund sajab.` are not accepted.
- minor · `u10-1 grammar` · "the da-infinitive from unit 7", which unit 7 called the "da-form".
- judgement · `u10-3 grammar` · "Estonians rarely say plus or minus" needs a native check ("miinus viis" is common).

### Back-translation

- none

### Verbatim

- none

### C9 (unit 10 recycling, health, three forms)

2026-10-02 · one fresh session that saw `docs/content.md`, `curriculum.md`, `tags.json`, `unit-10.json` with its diff against `ced1d36`, the items of units 1 to 9 that first teach the words used, both morphology runs (saved outputs and a rerun), and an independent back-translation made without the English.

Morphology

- none · unit 10 · `check.py` and `check.py --forms-units 10-10` both exit 0: 0 unknown forms, 0 `words` entries that are not a base form or not in the item, 0 triples that differ from Vabamorf, 0 nouns without a triple in their first live item. Rerun in this session, output identical to the saved outputs.
- none · 20 triples · checked by hand, all are the right base, genitive singular and partitive singular: kala, külm, nälg, meel, šokolaad, sügis, talv, viga, pea, kõht, jalg, palavik, kahju, paranemine, ilm, vihm, lumi, päike, kraad, suvi.
- none · 20 triples · each sits on the noun's first live item in course order. None of the 20 nouns appears in units 1 to 9. `talv` and `sügis` have theirs in u10-2 (`c10-3-14`, `c10-3-13`), ahead of the u10-3 items. No noun with a triple is shared between u10-4 and u10-3, so the result holds whichever of the two lessons is played first.
- none · seven new items · they bring no noun that is new to the course, so none of them needs a triple.

Sequencing

- none · `c10-1-16` · -le on a noun is this lesson's grammar, `maal` is from `c09-2-09`, da-infinitive after `meeldib` is this lesson's grammar.
- none · `c10-1-17` · `see` plus adjective plus noun in the base form, as in `c10-1-14` and unit 5.
- none · `c10-2-16` · `mul on` (unit 9), `seinal` (`c09-1-04`), genitive before a noun (unit 8), `oma` (units 8 and 9).
- minor · `c10-4-01` · `päevas` is a new use of the -s ending, a rate (per day), not a place. Time expressions with cases are unit 11. The note glosses it ("päevas = in a day"), so the item is learnable, but the note doesn't say this is the -s form of `päev`.
- none · `c10-4-01` · `Võtke` is the -ke command from u04-3, `rohtu` is known from `c09-4-02`, number plus partitive is unit 6, `kord` is known from `c01-3-01` with its triple kord, korra, korda.
- none · `c10-4-02` · `mida` (unit 6), regular present of `ütlema`, same question order as `c10-1-09`.
- none · `c10-3-16` · number plus partitive is unit 6, `null` from `c03-3-01`, `täpselt` from unit 6.
- none · seven new items · all tags exist in `tags.json` and fit. All `words` are base forms of words in the sentence.

Back-translation

- none · seven new items · all seven independent translations match the `en`. The translator read `see` in `c10-1-17` as this or that, and `lemmikloom` in `c10-2-16` as pet first, favourite animal second. Both `en` lines take the first reading.

English-speaker fit

- minor · `c10-1-10` · the note now reads "The fish stays in its base form. Forms: kala, kala, kala." With three identical forms the learner can't see that the base form was chosen, and nothing says the three are the same on purpose.
- minor · `c10-1-15`, `c10-3-05`, `c10-3-06`, `c10-3-09` · the note gives a pair and then the triple with the same forms again, for example "vihm, vihma. Forms: vihm, vihma, vihma." Correct, but said twice.
- minor · `c10-2-15` · the only note is "Forms: paranemine, paranemise, paranemist." It brings in the base word `paranemine` without a gloss and doesn't say that `Paranemist!` is the third form.
- minor · `c10-1-17`, `c10-2-16`, `c10-2-17` · Mul/Mulle items that are not strict, the same pattern as the existing finding in this unit's English-speaker fit section. I did not check what `strict` changes for the learner.
- judgement · `c10-2-16` · a plain having sentence ("Mul on seinal … pilt") placed in the lesson that teaches `mul on` as a feeling ("Mul on külm"). It carries no unit 10 grammar tag. A learner may be unsure which reading of `mul on` the lesson is about.
- none · seven new items · notes are in English and correct, cloze and hint fit, and no note contradicts its lesson's grammar text. The "Forms:" label is introduced in `c01-1-02`.
- none · `grep -ri "bjarne\|german\|saksa\|hamburg" content/` hits only lines in validation.md that quote this command.

Naturalness

- judgement · `c10-4-01` · bare `rohtu` with the English "the medicine". The back-translator calls the sentence natural, and adds that a doctor pointing at one prescription would often say `seda rohtu`, and that `ravim` is the more formal word. I can't judge how strongly a native would expect `seda` here.
- none · `c10-4-02` · natural per the back-translator. In a real exchange after a visit the past tense is more frequent, and the past is unit 12.
- none · `c10-1-16`, `c10-1-17`, `c10-2-16`, `c10-2-17`, `c10-3-16` · the back-translator found nothing grammatical but odd, and neither did I.

Blocking: 0

## Unit 11 · Time, days and dates

### Morphology

- minor · `c11-2-11` · `words` lists "öö", but the sentence has "Öösel", which Vabamorf treats as its own adverb lemma "öösel". The item note already calls it a one-off form; fine for coverage.

### Sequencing

- minor · `u11-dialogue` line 1 (Siim) · "Kas sul on reedel aega?" partitive with a positive "have" question; the u09-2 note teaches partitive with having only after numbers and after ei ole / pole.
- judgement · `c11-3-08` · "Mitmendal mail kontsert on?" verb last after a full noun subject; the unit 3 note says verb-last only with short pronouns. "Mitmendal mail on kontsert?" may sound more natural.
- judgement · `u11-dialogue` line 4 (Priya) · "Kahjuks töötan ma reedel õhtul." Unit 12 says "reede õhtul" for the same idea. Both occur; which to teach is a human call.

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `u11-2 grammar` · "place cases" depends on the unexplained "case" from unit 8.
- minor · `c11-3-16` · teisel korrusel = "on the second floor"; Estonian teine korrus is British "first floor" (see back-translation, where this is rated blocking).
- minor · `u11-2 sound` · "round o, as in lot" only works for British accents.
- minor · `c11-3-11` · hint "(of) February, on a date" is hard to parse.
- minor · `c11-2-09`, `c11-2-16` · not strict, while most items around them are.
- minor · `c11-2-07`, `c11-2-10` · the unit teaches verb-second reordering, yet `Ma lähen laupäeval turule.` and `Laupäeval lähen turule.` are not accepted.
- judgement · `u11-dialogue` · "Then the cinema is my present!" is not natural English.

### Back-translation

- blocking · `c11-3-16` · ET "Minu korter on teisel korrusel." · given "My flat is on the second floor." · In Estonia teine korrus is one storey above ground; the content writes British English (flat, mum, colour), where "second floor" is two storeys up. Use "first floor" or add a note on Estonian floor numbering. (Right in American English; the orchestrator may downgrade.)
- minor · `c11-2-05`, `c11-2-07` · "Ma töötan esmaspäeval ja teisipäeval." / "Laupäeval lähen ma turule." · the situation ("compare your weeks") points to the habitual reading ("on Mondays"); the English reads as one-off.
- minor · `c11-1-08` · "Mul ei ole kella." · no `alt` "Mul pole kella.".
- minor · `c11-3-05` · "Millal su sünnipäev on?" · no `alt` "Millal sinu sünnipäev on?", while `c02-2-01`, `u05-2-08` accept both su and sinu.
- judgement · `c11-3-08` · ET "Mitmendal mail kontsert on?" · meaning matches; word order may sound off ("Mitmendal mail on kontsert?" or "… kontsert toimub?").

### Verbatim

- rerun 2026-09-30 · open web: 9 of 13 dialogue lines searched. The other 4 lines, all 22 items and shadows and every note sentence were checked only against 33 fetched pages (Wikibooks, Omniglot, E nagu Eesti site, Lingvist, Keeleklikk and Keeletee outlines, Harno A2). No live search for those.
- minor · `u11-1` shadow 2 · "Mis päev täna on? Täna on neljapäev" is the first 7 words of the shadow string "Mis päev täna on? Täna on neljapäev, homme on reede." and stands as a question and answer pair in the Inglise-Eesti Vestmik (American English-Estonian Conversation Guide) scanned on the Internet Archive. Both halves are stock sentences of 4 and 3 words and the rest of the string differs, so minor. Item `c11-1-12` alone shares only "Täna on neljapäev". · https://archive.org/details/inglise-eesti-vestmik
- minor · `u11-3` shadow 1 · "Mis kuupäev täna on? Täna on viies mai." differs by one word from "Mis kuupäev täna on? Täna on viies juuni" in the Eesti-Rootsi Vestlussõnastik (Estonian-Swedish phrasebook) scanned on the Internet Archive. A stock date question with a stock answer, each half 4 words, month differs, so minor. Two other phrasebooks there have the same question with other dates. · https://archive.org/details/eesti-rootsi-vestlussonastik
- minor · `u11-1` grammar table · the first four rows "Kell on kaks." "Kell on veerand kolm." "Kell on pool kolm." "Kell on kolmveerand kolm." appear as one run in the same order in the textbook Complete Estonian. Seen only as the Internet Archive full-text search snippet, because the scan is lending-only. Each row is a 3 or 4 word stock clock sentence and the run is the plain quarter-hour paradigm for one hour, so minor. The fifth row and the English glosses are not in the snippet. · https://archive.org/details/completeestonian0000kits
- C8 2026-10-01 · open web: partial · Extracted 69 note sentences of 8+ words, 22 items and shadows of 5+ words (19 distinct), 13 dialogue lines of 4+ words. WebSearch: 7 of 69 note sentences (unit goal, both lesson 1 situation sentences, four lesson 1 clock explanations: what kell means, the literal answer, counting toward the next hour, the British English warning), then the session hit its 200-search cap, so 0 of 22 items and 0 of 13 dialogue lines went through it. Exact-phrase search on engines that honour quotes, all strings: Marginalia 69 of 69 notes, 22 of 22 items and shadows, 13 of 13 dialogue lines (330 quoted queries, whole sentences plus 6-word English and 5-word Estonian runs; 312 empty, 18 with unrelated hits only); Internet Archive full-text search of scanned books, the same 330 queries (279 empty, 49 with hits, 2 errors on one sound-note clause, rerun in another form with no hit). Its hits came from scans of Complete Estonian, Colloquial Estonian, E nagu Eesti, two Baltic phrasebooks and several Estonian phrasebooks and dictionaries, so printed textbooks are now partly covered. Not usable: Brave (429 and CAPTCHA), DuckDuckGo html and lite (CAPTCHA), Bing (returns no or unrelated results to scripted queries), Google (consent and JavaScript wall), Mojeek, Yep, Ecosia and Presearch (403), Startpage, Yandex and Qwant (JavaScript challenge), Seznam (no results for known phrases), Google Books API (quota), Wikimedia search API (429). Pages fetched and compared by 6-word English and 5-word Estonian overlap: 34 web pages (Omniglot time, phrases, numbers and writing pages; Talkpal time pages; Preply months; Pinhok; Loecsen; 101languages; mylanguages; Language Drops; Master Any Language; a WordPress and a Substack post on Estonian clock times; the AILO and Atlas Obscura Estonian time puzzles; Wikibooks Estonian and Estonian/Numbers; Wikivoyage phrasebook; Wikipedia Estonian grammar, phonology, orthography, Jaanipäev, Public holidays in Estonia, Independence Day; Wiktionary kell, kuupäev, nädalavahetus; Glosbe kell), one HiNative answer, and the full OCR text of 8 Internet Archive scans (Inglise-Eesti Vestmik, Eesti-Rootsi Vestlussõnastik, Igapäevane Eesti Keel, Colloquial Estonian, the MTC Estonian language guide, the Peace Corps Estonian competencies book, a descriptive grammar of Estonian, a reference volume on the Estonian language). Could not fetch: coLanguage (redirects to its app), Polyglot Club, LingoHut, knowbase.blog, Goethe-Verlag (403). Dismissed as generic or stock: "Days and months are written with" plus "small letters" in a Czech and a Polish phrase book (other languages, plain fact); the month list after "The months are" in Colloquial Estonian and a librarians' manual; "the anniversary of the Republic of Estonia" (literal gloss of the holiday name, Wikipedia and news sites); the glosses "Head uut aastat! (happy New Year)" and "Mis kuupäev täna on? (what's the date today?)"; "quarter of the way to" in the AILO puzzle solution (5 words, number differs); "sa oled väga lahke" (4 words, mylanguages.org). Result: 3 new matches above, all minor, no blocking match. Left to do: a large-index web search (WebSearch or Brave) for the other 62 note sentences, all 22 items and shadows and all 13 dialogue lines, since which 9 lines the earlier pass searched is not recorded. Marginalia has a small, mostly English index and the archive search covers books, not websites, so their empty results are weak evidence for Estonian course sites.
- C8 2026-10-01, second pass · open web: complete · Strings extracted again from the unit JSON: the note sentences (69 in the first pass, 76 by this pass's splitting, all searched because the 7 with a WebSearch query still lacked an exact-phrase web search), 22 items and shadows of 5+ words (19 distinct), 13 dialogue lines of 4+ words. Engine: Seznam (search.seznam.cz), which honours exact-phrase quotes and shows snippets, one query every 12 seconds. Searched live: 76 of 76 note sentences (80 quoted runs of 6 to 12 words), 22 of 22 items and shadows (25 queries, whole string plus each sentence of 4+ words), 13 of 13 dialogue lines (21 queries, same way). 126 queries, all HTTP 200; the control "Kas te räägite inglise keelt" passed all 14 times, before the run and after every 10 queries. 121 queries returned nothing, 5 returned results. Pages fetched to confirm and compared by 6-word English and 5-word Estonian overlap: a wordy.info blog post on telling the time in another language, speaklanguages.com Estonian days of the week (English and Czech), telling the time, months and seasons, kuulamineonkuld.ee school listening texts, lowkostak.cz and invia.cz Estonian phrase pages. Could not fetch: the fliphtml5 "EST Training sheet" (403), seen only as the Seznam snippet "Mis kuupäev täna on / Mitmes täna on? Täna on esimene jaanuar". Dismissed: "three quarters (of the way to) three" on wordy.info (literal gloss of that language's "dreiviertel drei", brackets in the source, same plain gloss as our 2:45 table row; the post is on the wordy.info blog, its address is left out because it contains a word the content grep forbids); "Mis päev täna on?" on speaklanguages.com and "Mis kuupäev täna on" on the fliphtml5 sheet and Estonian Wikipedia (4-word stock questions, the answers differ). No item of 5+ words and no dialogue line had any hit. Result: no new match. Limit: Seznam's index is mid-sized. Of 12 known web phrases tried afterwards it found 8 and missed "Kell on pool kolm", "Kell on veerand kolm", "Täna on esmaspäev" and "sa oled väga lahke", so an empty result is fair but not strong evidence.

### C9 (unit 11 recycling, patterns back, getting around and health, three forms)

2026-10-02 · one fresh session that saw `docs/content.md`, the Severity block and the first six Unit 11 subsections of this file, `curriculum.md`, `sequence.md`, `content/tags.json`, `content/unit-11.json` in full, the diff of unit 11 against main, the grammar notes of units 6 to 10 and the unit 3 note on question word order, the items of units 1 to 10 that first teach each word of the new items, the saved morphology runs (plain and `--forms-units 11-11`), the `content:check --shape` output before and after, the independent back-translation, and `src/contracts/content.ts` with `src/domain/grading.ts` for what `strict` and `alt` do. It did not see the plan, the PR or any other unit's C9 section.

Morphology

- none · unit 11 · both saved runs are clean and both reruns on 2026-10-02 give the same output byte for byte, exit 0: 0 unknown forms, 0 `words` entries that are not a base form, 0 `words` entries no form of the item can have, 0 triples that differ from Vabamorf, 0 nouns without a triple in their first live item. The only unknown capitalised forms are "Omari" and "Priya", both in `names.txt`.
- none · the 18 triples · checked by hand, base, genitive singular, partitive singular: nädalavahetus, nädalavahetuse, nädalavahetust; nädal, nädala, nädalat; kuupäev, kuupäeva, kuupäeva; mai, mai, maid; juuni, juuni, juunit; detsember, detsembri, detsembrit; oktoober, oktoobri, oktoobrit; tund, tunni, tundi; korrus, korruse, korrust; sünnipäev, sünnipäeva, sünnipäeva; märts, märtsi, märtsi; juuli, juuli, juulit; õnn, õnne, õnne; jaanipäev, jaanipäeva, jaanipäeva; vabariik, vabariigi, vabariiki; aastapäev, aastapäeva, aastapäeva; veebruar, veebruari, veebruari. All right. jõulud, jõulude, jõule is the plural set (nominative, genitive, partitive plural) and is marked "(plural only)", which is the right way to handle it.
- none · the 18 triples · each sits on the noun's first live item in course order. The ones where the order matters: mai on `c11-3-02` (u11-1, before `c11-2-14`), juuni on `c11-3-03` (before `c11-3-12`), detsember on `c11-2-15` (u11-2, before `c11-3-13`), oktoober on `c11-3-04` (u11-4, before `c11-3-20`), nädalavahetus on `c11-1-14` (before `c11-2-17`), tund on `c11-2-04` (before `c11-4-03`), vabariik and aastapäev on `c11-3-18` and veebruar on `c11-3-19`, now that `c11-3-11` is removed. No noun that is first live in unit 11 lacks a triple. Brasiilia is a name and has none.
- none · the 17 new items · every word form checked by hand and right: kesklinna, arstile, tunned, kolleegi, puhata, šokolaadi, süüa, kinos, olla, üheksandal mail, arsti juures, õe, neljapäeval, maja taga, Vabariigi, kahekümne neljandal veebruaril, kooli, viiendal oktoobril, Omari õele, jaanipäeval, tantsida, kassile, talvel, laua all, magada. Every `words` entry is the base form of a word in its sentence. `c11-3-21` leaves Omar out of `words`, as `c08-1-02` and `c09-3-14` do.
- minor · `c11-4-04` · `words` lists "öö" for "Öösel", the same case as the `c11-2-11` line above. The check accepts it.

Sequencing

- none · the 17 new items, words · every lemma has an earlier live item. `--shape` reports "new 0" for 15 of them. The other two are `c11-3-18` (vabariik, aastapäev) and `c11-3-19` (veebruar), which only take over the lemmas of the removed `c11-3-11`. Unit 11 still introduces 30 lemmas, as before. Lemmas that are first live in unit 11 are met in the same or an earlier lesson: nädalavahetus (u11-1) before `c11-2-17`; üheksas, mai, tund, lõppema earlier in u11-4 before `c11-4-02` and `c11-4-03`; sünnipäev, viies, oktoober, jaanipäev, neljas before `c11-3-19` to `c11-3-21`.
- none · the 17 new items, grammar from earlier units · all taught: su and the verb-last question (u03-2), partitive object of tundma (u09-3), short into form kesklinna (`d05-02`, u08-2), mul on and mul valutab (u09-2, u10-4), -le on a noun (u09-4, u10-1), oskama and tahtma with the da-form and pidama with the ma-form (u07-1, u07-2), puhata and olla given in the item notes, meeldib with the da-form and a noun in -le (u10-1), the clock with veerand (u06-4), kinos (table in u08-2), the genitive owner (u08-1), the place words taga, all, juures (u08-3, u08-4).
- none · the 17 new items, grammar inside unit 11 · each item uses only what its own or an earlier lesson's note explains, in file order u11-1, u11-2, u11-4, u11-3. The six new u11-1 items use no unit 11 grammar. nädalavahetusel and õhtul are in the u11-2 table. kell plus a number and üheksandal mail are in the u11-4 note, neljapäeval and öösel in u11-2. viiendal oktoobril is in the u11-4 and u11-3 notes, jaanipäeval and talvel follow u11-2.
- none · the 17 new items · no unit 12 grammar. There is no past form. `c11-4-01` and `c11-4-02` are a present-tense wish and duty with a later time, no more than the existing `c11-2-07`.
- none · tags · every tag on the new items is honest. `g:modal-verbs` sits on oskama (`c11-2-17`), tahtma (`c11-4-01`) and pidama (`c11-4-02`), as in unit 7. `g:liking` sits on the three meeldib items (`c11-2-18`, `c11-3-21`, `c11-3-22`). `g:place-words` sits on arsti juures, maja taga and laua all. `g:genitive-possession` sits on õe tund, Vabariigi aastapäev, kooli sünnipäev and Omari õele. `g:time-expressions-cases` sits on every item with a time word in -l or with kell. None of these five is missing where an item exercises it. `c11-1-19` tags arstile as `g:outer-place-cases`, as `c09-3-14` does. `c11-3-19` has a genitive in the holiday's fixed name and no `g:genitive-possession`; the item before it carries that point.

Back-translation

- none · the 17 new items · the meaning matches the given English in all 17. The differences are wording only: downtown for city center, coworker for colleague, class for lesson, 7:15 for a quarter past seven, May 9th for the ninth of May, like to for like with -ing.
- none · `c11-4-01` · the back-translator warns that veerand kaheksa is 7:15. The given English says a quarter past seven, so it is right.
- none · `c11-1-17` · rated natural. Remark: sõidab is slightly more usual for a vehicle and "viies buss" is the colloquial short form, but läheb is said all the time. `d05-02` in unit 8 already teaches "buss läheb kesklinna".
- none · `c11-1-20` · rated natural. Remark: mu is the neutral spoken form, minu the full one. The course has not taught mu, so minu is the form the learner knows.
- none · `c11-4-03` · remark: tund is one class period, not a whole course. The given "lesson" says that.
- judgement · `c11-3-20` · ET "Meie kooli sünnipäev on viiendal oktoobril." · given "Our school's birthday is on the fifth of October." · the Estonian is natural, schools do celebrate a kooli sünnipäev. In American English "our school's anniversary" may read more naturally than "birthday". "birthday" keeps the link to sünnipäev that the lesson teaches.
- judgement · `c11-3-21` · ET "Omari õele meeldib jaanipäeval tantsida." · meaning matches. The bonfire and the dancing happen on the evening of June 23, which is jaaniõhtu or jaanilaupäev, while jaanipäev is strictly June 24. "jaaniõhtul tantsida" may be the more usual wording. People use jaanipäev loosely for the whole holiday, so nobody would call the sentence wrong.

English-speaker fit

- none · the 17 new items · the notes are correct and use only terms the course has explained (partitive from unit 6, da-form and ma-form from unit 7, genitive and place word from unit 8, -le from unit 9). Each cloze word is in its sentence. The English is American: fall, movie theater, city center, colleague. The only name is Omar, from the existing cast. The two items said to one person (`c11-1-16`, `c11-1-20`) carry "(to a friend)".
- none · `c11-3-11` split · nothing is lost. `c11-3-18` keeps the full name, the literal gloss and Eesti, and adds the genitive remark. `c11-3-19` keeps kahekümne neljandal veebruaril with the same cloze. All seven lemmas of the old item are still live. `c11-3-12`, which explains kahekümne neljandal, now comes before the Independence Day date and no longer after it.
- minor · `c11-1-16` · "Kuidas su tervis on?" has no `alt` "Kuidas sinu tervis on?", while `u05-2-08` accepts both su and sinu. The same gap is recorded above for `c11-3-05`. The back-translator adds that "Kuidas tervis on?" without su is just as common.
- minor · `c11-1-19` · "Mul on arstile veel üks küsimus." has no `alt` "Mul on veel üks küsimus arstile.", an equally usual order. `c09-2-16` has an `alt` for exactly this kind of swap.
- minor · `c11-2-17`, `c11-2-18`, `c11-4-01`, `c11-4-02`, `c11-4-03`, `c11-4-04`, `c11-3-21`, `c11-3-22` · each has a time word that can also start the sentence or move, and no `alt`. "Nädalavahetusel ei oska ma puhata." or "Meie maja taga on öösel väga pime." would be graded wrong. This is the gap already recorded above for `c11-2-07` and `c11-2-10`, and unit 11 has no `alt` at all.
- minor · `c11-1-17`, `c11-1-19`, `c11-1-20`, `c11-4-01`, `c11-3-18`, `c11-3-22` · not `strict`, so a full-sentence answer with the wrong ending is graded as a typo and not as wrong: kesklinn for kesklinna (`d05-02` with the same form is strict), arstil for arstile (`c09-3-14` is strict), tunnen for tunned or kolleeg for kolleegi (`c09-3-03` is strict), kino or kinno for kinos, Vabariik for Vabariigi (the removed `c11-3-11` was strict), kassil for kassile or magama for magada (`c11-3-21` and `c11-2-18`, the same pattern, are strict).
- minor · `c11-1-17` · the hint "number" is the cloze word "number" itself, so the gap gives nothing to recall. The only other item in the course with this is `c06-1-03`.
- minor · `c11-3-19` · takes over the hint "(of) February, on a date" from `c11-3-11`, which is recorded above as hard to parse.
- minor · `c11-3-22`, `c11-4-01` · small gaps in the notes. magada is the first da-form of magama in the course (unit 7 has only "Ma lähen magama") and the note does not give "magama, magada", while `c11-2-17`, `c11-2-18` and `c11-4-01` give the pair for their verb. kinos is the first use of that form in an item and the note does not give "kino, kinos"; the form is in the u08-2 table.
- minor · `c11-1-18` · the note says only that two complaints are joined with ja. It does not say that mul covers both halves, or why the second half is "kõht valutab" when unit 10 taught "Mul valutab kõht".
- minor · `c11-1-16` to `c11-1-21` · none of the six fits the u11-1 situation (a dead phone, working out the date and the days until the weekend). They are about health, a bus, a doctor, a colleague and fall weather. 6 of the lesson's 13 items are now outside its situation.
- minor · `c11-4-04`, `c11-3-22` · the dark behind the house does not fit the u11-4 situation (planning dates and times with a roommate), and the cat under the table does not fit u11-3 (a birthday and the Estonian holidays). The other new items in u11-2, u11-4 and u11-3 fit.

Grep

- none · `grep -ri "bjarne\|german\|saksa\|hamburg" content/` hits only lines in this file that quote the command (three, with this one). Nothing in `content/unit-11.json`.

Summary: 0 blocking, 11 minor, 2 judgement.

## Unit 12 · Plans and what happened

### Morphology

- minor · `c12-1-10` · `words` lists "külla" as a base form. Vabamorf reads it as the short illative of "küla"; ÕS has "külla" as an adverb in "külla tulema", so not wrong, but it breaks the pattern the other items follow (which would give "küla").

### Sequencing

- minor · `c12-3-18` (also shadow) · "Kohtumiseni!" uses the terminative -ni (unit 18); glossed "until we meet" but not marked learn-whole.
- minor · `u12-dialogue` line 4 (Hana) · "Me sõitsime reede õhtul." genitive day before õhtul; unit 11 taught only "reedel" / "reedel õhtul", so this form is new and unexplained.
- minor · `c12-3-10` · "Ma sain sõbralt kirja." whole (genitive) object after saama (unit 23), unexplained.

### Coverage

- run 2026-09-30 · EKI A1 coverage checked from the main checkout. The numbers and the missing A1 words for this unit are only in the gitignored `content/_internal/coverage.md` (L7). Missing words are recorded, not findings: adding vocabulary is a later content decision.

### English-speaker fit

- minor · `c12-3-06` · tuli = "came back"; "back" is not in the Estonian.
- minor · `u12-2 sound` · "rounded o, as in hot" only works for British accents.
- minor · `u12-2 sound` vs u01/u02/u06/u09–u11 · õ gets three recipes (o with flat lips; between but and bird; bed with the tongue pulled back). Make them consistent.
- minor · `c12-1-02`, `c12-2-01`, `c12-1-07` … · no `alt` although the unit teaches pronoun drop and reordering; "Tomorrow I'm going to Tartu" does not accept `Ma sõidan homme Tartusse.`, `Homme sõidan Tartusse.` or `Homme lähen ma Tartusse.` (and "going" invites minema).
- minor · `c12-1-01`, `c12-1-05` · not strict.
- minor · `c12-1-04`, `u12-2 grammar` · "ma-infinitive" here, "ma-form" in unit 7.
- judgement · `u12-dialogue` · "My sister has her birthday on Saturday." would more naturally be "It's my sister's birthday on Saturday."

### Back-translation

- minor · `c12-3-06` · ET "Minu vend tuli eile Kanadast." · given "My brother came back from Canada yesterday." · the English adds "back"; the Estonian has no tagasi.

### Verbatim

- minor · `c12-2-09` · "Ma ootasin sind pool tundi." / "I waited for you for half an hour." · both the Estonian and the English match the 50languages / Goethe-Verlag phrasebook, lesson 24, word for word. Kept as a stock phrase by the owner's decision of 2026-09-30 (blocked.md "C7 rerun unit 12 verbatim"). · https://www.goethe-verlag.com/book2/EN/ENET/ENET026.HTM , https://www.goethe-verlag.com/book2/ET/ETPL/ETPL026.HTM
- rerun 2026-09-30 · open web: all dialogue lines and items of 5+ words searched, plus 16 of 50 note sentences (Bing, loose with quotes). All strings also checked for 5-word runs against all 100 50languages EN–ET lessons, Wikibooks, Omniglot, Wikipedia and Lingvist. 34 note sentences had no live search.
- C8 2026-10-01 · open web: complete · searched live with exact-phrase quotes on Seznam (search.seznam.cz, scripted, 10 s apart): 62 of 62 note sentences of 8+ words (lesson grammar, sound notes, item notes, situations; 74 queries, because a string holding several sentences got one query per sentence; this pass splits the notes into 62 strings where the earlier pass counted 50), 22 of 22 item and shadow strings of 5+ words (20 distinct; 26 queries, whole string plus each sentence of 3+ words; no alts in this unit and every cloze is a single word), 16 of 16 dialogue lines of 4+ words (28 queries, same way). 128 queries, none failed or blocked. The control "Kas te räägite inglise keelt" passed 14 of 14 times, once every 10 queries, and two long quoted control sentences with commas found their known Wikipedia page, so quotes and punctuation work. 124 queries returned nothing. Four returned results: "Ma ootasin sind pool tundi" found the Goethe-Verlag lesson 24 page (the known match above, seen in the result snippet, not fetched again); "Kas sa tuled ka?" (4 words, excepted) is an example on a Czech grammar page, fetched to confirm, and no other 4-word run of our Estonian is on it (https://www.mmh.cz/estonsky/casovani.htm); "Mina olin kodus" (3 words) and "Mida sa seal teed?" (4 words) appear only in a blog, a privacy page and an IKEA guide, none of them teaching sources. Not searchable: nothing. Limit: Seznam's index is smaller than Google's or Bing's, mainly for English pages. Result: no new match.

### C9 (unit 12 patterns back, three forms)

2026-10-02 · one fresh session that saw `docs/content.md`, lines 1-30 and 697-731 of this file, `content/unit-12.json` in full, the diff of that file against main, `content/tags.json`, `src/contracts/content.ts`, `src/domain/grading.ts`, the docstring of `scripts/content/morph/check.py` and its `not-nouns.txt`, the unit 12 section of `curriculum.md`, the lines of `sequence.md` that name the tags used here, and from units 01–11 the items and lesson grammar sentences that hold the words and grammar of the three new items (pulled by script, not read in full). It compared the saved `shape-before.txt` with `shape-after.txt`, read `bt-output.md`, reran `check.py` plain and with `--forms-units 12-12` and compared both with the saved runs, ran the grep below, and ran the real `grade` of `src/domain/grading.ts` on sample answers with a throwaway script. The grep printed five lines from other sections of this file that quote the command; nothing else of another unit's section was read. It did not see the plan, the PR or any other unit's C9 section.

Morphology

- none · both runs · `check.py` and `check.py --forms-units 12-12` both exit 0 and their output is byte for byte the saved `morph-after.txt` and `morph-forms-after.txt`. Unit 12 block: 0 unknown forms, 0 unknown capitalised forms outside `names.txt`, 0 `words` entries that are no base form, 0 `words` entries no form of the item can have, 0 triples that differ from Vabamorf, 0 nouns without a triple in their first live item. All units: 83 triples checked, 0 differ.
- none · `c12-1-17` · by hand: Juulis (juuli, inessive), tahan (tahtma, I form), iga päev (base form, as a time phrase), ujuda (da-infinitive of ujuma). `words` juuli, tahtma, mina, iga, päev, ujuma are the base forms of all six words.
- none · `c12-2-16` · by hand: Veebruaris (veebruar, inessive), käisin (käima, past I form), arsti (genitive of arst, before juures), juures. `words` veebruar, käima, mina, arst, juures are the base forms of all five words.
- none · `c12-3-19` · by hand: Mulle (mina, allative), meeldis (meeldima, past he / she form), metsas (mets, inessive), jalutada (da-infinitive of jalutama). `words` mina, meeldima, mets, jalutama are the base forms of all four words.
- none · the triples · there are eleven triples on ten items (`c12-3-09` carries two). All correct by hand, singular base, genitive, partitive: puhkus, puhkuse, puhkust (`c12-1-06`); rand, ranna, randa (`c12-3-05`); restoran, restorani, restorani (`c12-3-07`); mets, metsa, metsa and põder, põdra, põtra (`c12-3-09`); kiri, kirja, kirja (`c12-3-10`); reis, reisi, reisi (`c12-3-12`); tervitus, tervituse, tervitust (`c12-3-15`); park, pargi, parki (`c12-2-11`); õu, õue, õue (`c12-2-10`); kohtumine, kohtumise, kohtumist (`c12-3-18`). None is plural only.
- none · the triples · each sits on the noun's first live item in course order (u12-1, u12-2, u12-4, u12-3), counted over units 01–12: no earlier unit has any of the eleven in an item, shadow or dialogue line. mets is on `c12-3-09` (u12-4), before the new `c12-3-19` (u12-3). kiri is on `c12-3-10` (u12-4), before `c12-2-14` (u12-3). reis is on `c12-3-12`, before `c12-3-13`. These eleven are all the lowercase nouns unit 12 introduces; the other new entries are verbs, adverbs, adjectives and place names.
- minor · `c12-2-10` · ten of the eleven words are nouns in their sentence. õu is not: the course has it only in "Lapsed mängisid õues.", given as "outside", and dictionaries list õues as an adverb. The triple is right for the noun õu (a yard), but the note is only "Forms: õu, õue, õue." and the course never says what õu means or that õues is its in form. Unit 10 taught väljas for "outside" and the two are not set against each other.

Sequencing

- none · `c12-1-17` · words: juuli `c11-3-07`, tahtma `d04-03` (u07-1), mina unit 1, iga and päev `c11-2-16`, ujuma `c07-1-08`. Grammar: tahtma with the da-form u07-1; months with -s u11-2, which lists juulis; iga päev without an ending u11-2; verb second after a time word u03-2, repeated in u12-1; present for a plan u12-1, its own lesson. Nothing from u12-2 or later.
- none · `c12-2-16` · words: veebruar `c11-3-19`, käima `c12-2-12` (same lesson, earlier), arst `c02-1-03`, juures `c08-3-06` (u08-4). Grammar: käisin and käima with an in or at place are in the u12-2 grammar, its own lesson; place words after the genitive u08-3, juures u08-4; arsti juures already in `c09-2-16` and `c11-4-02`; months with -s u11-2; verb second u03-2. Nothing from u12-4 or u12-3.
- none · `c12-3-19` · words: meeldima `c10-1-01`, mets `c12-3-09` (u12-4, the lesson before), jalutama `c12-2-11` (same lesson, earlier). Grammar: mulle meeldib with the da-infinitive u10-1; the past he / she form in -s u12-2 (meeldima is regular, meeldi- plus -s); metsas, the in form, unit 8. u12-3 is the unit's last lesson, so nothing comes from later.
- none · shape · `shape-after.txt` against `shape-before.txt`: each lesson of u12-1, u12-2 and u12-3 goes from 12 to 13 items, each new item brings 0 new lemmas, and iga, juuli, veebruar (unit 11), käima, mets and jalutama (unit 12) leave the single-use list.
- none · tags · true of the sentence: `c12-1-17` g:modal-verbs, g:infinitives, g:time-expressions-cases, t:free-time; `c12-2-16` g:simple-past, g:place-words, g:time-expressions-cases, t:health; `c12-3-19` g:liking, g:infinitives, g:simple-past, t:holidays. A month in -s carries only g:time-expressions-cases in unit 11 too (`c11-2-14`), and arsti juures carries no g:genitive-possession in `c09-2-16` and `c11-4-02` either.
- minor · `c12-1-17` · g:future-with-present is weak here. The wanting is now and only the swimming is in July, and English uses the present in the same place ("I want"), so the sentence does not show the present doing the work of "will". Every other item of u12-1 has the tag.
- minor · `c12-1-17`, `c12-2-16` · no g:word-order-v2, although both start with the time word and put ma after the verb. The lessons are split on this already: `c12-1-02`, `c12-1-12` and `c12-2-01` have the tag, `c12-1-03`, `c12-1-04`, `c12-1-07`, `c12-2-05`, `c12-2-07`, `c12-2-12` and `c12-2-15` do not.
- minor · `c12-3-19` · no g:inner-place-cases for metsas. `c12-2-11` "Me jalutasime pargis." in the same lesson has it, as does `c11-4-01` for kinos.

Back-translation

- none · `c12-1-17` · back "In July I want to swim every day." · given the same. Verdict natural. Remarks: iga päev goes with ujuda; Juulis has no year, so the coming July or July in general; "Ma tahan juulis iga päev ujuda." and "Juulis tahan iga päev ujuda." are equally usual; "Juulis ma tahan …" is heard but less standard than the given order.
- none · `c12-2-16` · back "In February I went to the doctor." · given the same. Verdict natural. Remarks: käisin covers one visit or several, one being the default; arsti is "a doctor" or "the doctor"; käisin means a round trip; "Ma käisin veebruaris arsti juures." and "Veebruaris käisin arsti juures." are equally usual.
- none · `c12-3-19` · back "I liked walking in the woods." · given "I liked walking in the forest." Same meaning; the back-translator names "forest" as equally right. Verdict natural. Remarks: the past can be a general liking or one occasion, and the sentence alone leans to the general one; jalutada is walking for pleasure; the given order is the most neutral, "Mulle meeldis jalutada metsas." and "Metsas meeldis mulle jalutada." are correct with a different weight.

English-speaker fit

- none · the three notes · correct, and each starts from something taught: "as in unit 7" (u07-1 has tahtma with the da-form), "the place word from unit 8" (the term and juures are in u08-3 and u08-4), "as in unit 10" (u10-1), "The month takes -s" (u11-2). The `c12-2-16` note matches the one on `c11-4-02`. The triple itself is explained in u05-1 (the stem form) and u06-2 ("the third form of every noun").
- none · the three new items · American English throughout. Each cloze word is in its sentence (tahan, juures, meeldis). The hints help without giving the word: "I want", "at, by" (the gloss u08-4 gives juures, where the English sentence has "to"), "liked (it pleased)" (in line with "to me pleases" on `c10-1-01`). No name, no home country, no reference to a specific learner.
- none · situations · `c12-1-17` fits u12-1 (a plan for the summer). `c12-3-19` fits the postcard of u12-3. `c12-2-16` fits u12-2 only loosely: the situation is a colleague asking about your week, and February is further back, like "Eelmisel aastal elasin ma Mehhikos." already in the lesson.
- minor · `c12-2-16` · not strict, the only item of u12-2 without it. In produce mode `grade` returns "almost" for "Veebruaris käin ma arsti juures." (present for past, the point of the lesson) and for "Veebruaris käisin ma arst juures." (no genitive, the point of the note). The same slip on the strict neighbour `c12-2-12` ("Üleeile käin ma kinos.") is "wrong". `c12-1-17` and `c12-3-19` are strict like their neighbours.
- minor · `c12-1-17`, `c12-2-16`, `c12-3-19` · no `alt`, like every item of the unit, so the finding on `c12-1-02` above holds for them too. `grade` returns "wrong" for "Juulis tahan iga päev ujuda.", "Ma tahan juulis iga päev ujuda.", "Veebruaris käisin arsti juures.", "Ma käisin veebruaris arsti juures." and "Mulle meeldis jalutada metsas.", all of which the back-translator calls correct and the first four equally usual.
- minor · `c12-1-17`, `c12-3-19` · the notes say "da-form" (unit 7's word). The u12-3 grammar and `c12-1-13`, in the same lesson as `c12-3-19`, say "da-infinitive", and so does u10-1, which the `c12-3-19` note points to. Same kind of mix as the ma-infinitive finding above.
- minor · `c12-3-05` · the note now names randa twice with two jobs: "rand, randa: the short into form" and then "Forms: rand, ranna, randa", where randa is the partitive. Both are right, but nothing says the two forms look the same, and the sentence uses the first.
- minor · `c12-3-18` · the triple brings in kohtumine, which the note does not gloss ("Literally: until we meet" explains the whole word, not the noun, a meeting). Together with the existing -ni finding, the learner gets three forms of a word the course never translates.
- judgement · `c12-1-17`, `c12-3-19` · position. Each comes after the line that closes its lesson: `c12-1-17` after "Näeme järgmisel nädalal!", `c12-3-19` after "Kohtumiseni!", the sign-off of the postcard that u12-3 otherwise follows from "Kallis Liis!" down. `c12-2-16` at the end of u12-2 breaks nothing.

Grep

- none · `grep -ri "bjarne\|german\|saksa\|hamburg" content/` hits only lines of this file that quote the command: five in other sections, six with this one. No hit in `content/unit-12.json` or any other content file.

Summary: 0 blocking, 9 minor, 1 judgement.

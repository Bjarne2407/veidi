# Learning design audit, 2026-10-01

Written by a Claude Opus agent at Bjarne's request; the decisions that
followed are in `docs/decisions.md`.

Bjarne asked two things on 2026-10-01: whether Veidi's vocabulary and unit design is an efficient way to learn the basics of Estonian, and whether a learner on 10 minutes a day still gets new lessons after weeks, or whether the review backlog crowds them out. This report holds the research behind both questions (section 1), the check of the 12 units against it (section 2), the backlog simulation (section 3) and the decision (section 4). The requirements research for the content pipeline is in [`content/pipeline/research.md`](../../content/pipeline/research.md) and is cited here, not repeated.

## 1. Research

How to read the sources: where a publisher page blocks automated access, the abstract was read through the OpenAlex index and the link goes to the DOI. Claims that rest on a secondary source say so.

### 1.1 Word frequency and coverage

A small set of words does most of the work, and the curve flattens fast. In Nation's counts on the British National Corpus lists, [the first 1,000 word families made up 80.88% of the running words of a novel and 81.54% of a children's movie](https://www.lextutor.ca/cover/papers/nation_2006.pdf). In the same paper, [the first 2,000 families covered about 89% of unscripted conversation, and 3,000 families plus proper nouns covered a little over 96%](https://www.lextutor.ca/cover/papers/nation_2006.pdf).

How much coverage a listener needs is disputed. Nation set 98% as the target, which needs [6,000 to 7,000 word families for spoken text and 8,000 to 9,000 for written text](https://www.lextutor.ca/cover/papers/nation_2006.pdf). A later listening experiment found that [most listeners understood informal narratives adequately at 90% coverage and reliably at 95%, which needs 2,000 to 3,000 families](https://doi.org/10.1093/applin/ams074). An analysis of a spoken corpus found that [2,000 families give less than 95% of everyday speech](https://doi.org/10.1093/applin/24.4.425), and Schmitt and Schmitt argue that [the high-frequency band worth teaching directly is the first 3,000 families](https://doi.org/10.1017/S0261444812000018).

All of these numbers are for English. I found no published coverage curve for Estonian that I could open. A count by word family or lemma also hides the work of learning forms, and Estonian has [fourteen cases in singular and plural](../../content/pipeline/research.md) (see 1.4).

None of the sources reports coverage for 500 words. What they do show is that even 1,000 families leave about one running word in five unknown. So a first 500 words cannot aim at understanding open speech. It can aim at the set situations of A1 (1.2), with the words chosen by frequency and by need in those situations. Frequency is a reason to teach a word, it does not make the word easier: in a controlled study, [word frequency hardly affected how well new foreign words were learned or kept](https://doi.org/10.1111/0023-8333.00110).

Two sentence-based apps order their material by frequency. Clozemaster [blanks the least common word of each sentence among the 10,000 most common words of the language](https://www.clozemaster.com/faq). Speakly says it [teaches the 4,000 statistically most relevant words](https://www.speakly.me/).

### 1.2 CEFR A1 scope

A1 is narrow by definition. The global scale says an A1 user [can use familiar everyday expressions and very basic phrases for concrete needs, introduce themselves, ask and answer questions about personal details, and interact simply if the other person talks slowly and helps](https://en.wikipedia.org/wiki/Common_European_Framework_of_Reference_for_Languages). The vocabulary descriptor is [a basic repertoire of isolated words and phrases related to particular concrete situations](https://www.eurosla.org/monographs/EM01/211-232Milton.pdf).

Measured vocabulary at A1 is small. On a recognition test of the 5,000 most frequent words, [learners at A1 scored under 1,500, and group means at A1 ranged from 894 to 1,492 in a study of learners of English, French and Greek](https://www.eurosla.org/monographs/EM01/211-232Milton.pdf). Those are words recognized, not words produced.

Cited hours for A1 differ by body: [Goethe-Institut 60 to 150, Alliance française 60 to 100, Cambridge 90 to 100 cumulative hours](https://en.wikipedia.org/wiki/Common_European_Framework_of_Reference_for_Languages). This is from Wikipedia's table, the Cambridge and Council of Europe pages refused automated access. For Estonian, the University of Tartu's courses give a direct figure: [each module is 56 academic hours, module I runs from zero to A1.1 and module II from A1.1 to A1.2](https://maailmakeeled.ut.ee/en/estonian-summer-courses), so A1 is two modules, 112 academic hours of class.

Estonia's state exams start above A1: [they exist at four levels, A2, B1, B2 and C1](https://www.harno.ee/eesti-keele-tasemeeksamid). I found no official A1 description. The official A2 description puts the A2 lexicon at [about a couple of thousand words, perhaps three thousand for understanding, and calls it hard to pin a level's vocabulary down with a list](https://www.harno.ee/sites/default/files/documents/2021-06/Algaja-keelekasutaja.-A2-tase.pdf). The Institute of the Estonian Language publishes [level-tagged word lists for adult learners from A1 to C1](https://sonaveeb.ee/about) under Sõnaveeb's teacher tools. The A1 topics and situations that Estonian course plans share are listed in [`content/pipeline/research.md`](../../content/pipeline/research.md).

### 1.3 Chunks and phrases versus single words

The case for phrases is strong on what fluent language looks like and thinner on how to teach it. A corpus study estimated that [about half of spoken and written text consists of prefabricated word combinations](https://doi.org/10.1515/text.1.2000.20.1.29). In a small classroom experiment (32 students, 22 teaching hours), [the group whose attention was drawn to fixed phrases was judged more proficient in an oral interview by blind judges](https://doi.org/10.1191/1362168806lr195oa). A review of the experimental work concludes that [learners gain a lot from a repertoire of formulaic sequences but are slow to build one](https://doi.org/10.1017/S0267190512000050).

Phrases can be taught with the same methods as words, at a cost. When students were taught words and idioms the same way, [idioms were learned somewhat less well, review lifted both, and after 12 days almost all were recognized but at best about half were recalled](https://doi.org/10.1002/tesj.13). Picking phrases up by exposure takes many meetings: [sizable gains for collocations came at 15 encounters in a graded reader](https://doi.org/10.1111/j.1467-9922.2012.00729.x).

The evidence does not show that a sentence context makes the single words in it stick better. [Learners who met a word in one glossed sentence scored the same as learners who studied a word pair](https://doi.org/10.1177/1362168806072463). In another comparison, [words in lists and in single sentences were retained better than words met in longer text, and a gloss in the first language beat a gloss in the target language](https://cris.haifa.ac.il/en/publications/memorizing-new-words-does-teaching-have-anything-to-do-with-it). Deliberate study is also far from complete: a meta-analysis of flashcards, lists, writing and gap fills found [average gains of about 60% right after study, falling to 39% for meaning recall and 25% for form recall on delayed tests](https://doi.org/10.1111/modl.12671).

What I did not find: a controlled comparison of phrase-first against word-first courses for complete beginners, in Estonian or any case-rich language. For Estonian there is a practical argument. The official A2 description says [forms should be learned with their function in sentences, and not as tables alone](../../content/pipeline/research.md), and a phrase carries the case form in use.

### 1.4 Grammar order for Estonian

The evidence here is what courses do. It is consistent, but it is practice, not experiment.

| Course | Early | Later |
| --- | --- | --- |
| [Keeleklikk](https://www.keeleklikk.ee/en/A/coursemap/list/1), 16 chapters for A1 and A2, by tutorial title | Chapter 1 "Sit! Don't sit!", chapter 2 "I speak Estonian" and "My telephone, your telephone", chapter 3 "Where are you? I am in Tallinn", chapter 4 "Words change" and "I drink tea", chapter 5 "I have three friends", chapter 6 "A tomato, tomatoes, two tomatoes" and "I'm going to the gym", chapter 7 "To do" and "I must tidy up" | "What did you do yesterday?" in chapter 9, "I listened to music" in chapter 10, "Have you ever worked at a circus?" in chapter 13 |
| [University of Tartu modules](https://maailmakeeled.ut.ee/en/estonian-summer-courses) | Module I (to A1.1): pronouns, present tense, nominative, genitive and partitive, local cases, the have and like constructions, imperative | Module II (to A1.2): simple past, ma- and da-infinitive, postpositions. Module III (to A2): present perfect, cases in the plural |
| Six A1 course plans of Estonian language schools, in [`content/pipeline/research.md`](../../content/pipeline/research.md) | The three basic forms (nominative, genitive, partitive) with each new word, present tense, place cases | Simple past appears in A1 plans, while the official A2 description still calls it error-prone at A2 |

The shared order is: present before past, the three basic case forms from the first weeks and learned word by word, place cases early, past tense in the second half of A1, plural cases after A1.

I found no published grammar order for Speakly and no table of contents for the textbook "E nagu Eesti", which matches the note in [`content/pipeline/research.md`](../../content/pipeline/research.md).

Acquisition research says the partitive is the hard part and stays hard. In a corpus study of an Estonian child, [the mother used the partitive for objects more than the other two cases, yet the child underused it and overextended the genitive and nominative](https://www.bu.edu/bucld/files/2016/09/BUCLD40_Vihman_Lieven_Theakston1.pdf). Adult second-language speakers of Estonian with Russian as their first language showed [large variability in object case in a fill-in task (91 speakers)](https://doi.org/10.1177/1367006911405580). For the related Finnish, a learner-corpus study calls the partitive [a constant struggle, with German and Dutch learners at lower levels replacing it with the uninflected form](http://urn.fi/URN:NBN:fi:jyu-201501071039). I found no acquisition-order study of English-speaking learners of Estonian.

### 1.5 Cognates and loanwords

Cognates help where they exist. In a controlled study, [cognates were easier to learn and less likely to be forgotten than noncognates](https://doi.org/10.1111/0023-8333.00110). There is a catch: Japanese learners [recalled the forms of English loanwords more easily but, right after learning, used them less well in a gap-fill than noncognates](https://doi.org/10.1177/1362168814541752).

English speakers get little of this in Estonian. In the Estonian Etymological Dictionary, with about 4,800 to 5,400 stems, [Low German loans are the largest loan layer at 8.8 to 12.2% of stems and High German loans add 6.6 to 9.4%, while only one stem is a clear direct loan from English, in a dictionary that leaves out stems with foreign spelling](https://www.kirj.ee/public/trames_pdf/2013/issue_3/Trames-2013-3-273-300.pdf). Wikipedia gives a higher figure, [22 to 25% Low Saxon and High German loans](https://en.wikipedia.org/wiki/Estonian_vocabulary). International words are the other source. The A2 description counts [the many internationally spread stems as a reason understanding runs ahead of production](https://www.harno.ee/sites/default/files/documents/2021-06/Algaja-keelekasutaja.-A2-tase.pdf), and it warns that [learners overuse international words where an Estonian word exists](../../content/pipeline/research.md). I found no count of how many of the most frequent Estonian words an English speaker can recognize.

### 1.6 Spacing and retrieval practice

This is the best-supported part of the design.

- Testing beats rereading for delayed recall. [Students who took recall tests kept more after two days and a week than students who restudied, although the restudy group felt more confident](https://doi.org/10.1111/j.1467-9280.2006.01693.x). With foreign vocabulary, [repeated testing after the first correct answer had a large effect on delayed recall and repeated study had none](https://doi.org/10.1126/science.1152408).
- Spacing beats massing. A meta-analysis of 317 experiments found that [the gap between sessions that gives the best retention grows with how long the material must be kept](https://doi.org/10.1037/0033-2909.132.3.354). A review of ten study techniques gave [high utility only to practice testing and distributed practice](https://doi.org/10.1177/1529100612453266).
- Learners misjudge this. With flashcards, [spacing worked better for 90% of participants while 72% believed massing had worked better](https://doi.org/10.1002/acp.1537). Bjork calls such conditions [desirable difficulties: they slow performance during practice and improve long-term retention](https://bjorklab.psych.ucla.edu/research/).
- Recall beats recognition as practice when feedback follows. [A short-answer quiz with feedback led to better retention three days later than a multiple-choice quiz or rereading; without feedback the multiple-choice quiz did better](https://doi.org/10.1080/09541440601056620).
- Producing the foreign form is the hardest kind of knowledge and the most useful to practice. Tests of 435 learners confirmed [a difficulty order from passive recognition (easiest) to active recall (hardest)](https://doi.org/10.1111/j.0023-8333.2004.00260.x), and [learning word pairs in the productive direction gave larger gains in spelling and in productive knowledge](https://doi.org/10.1177/0033688209343854).
- More retrievals in one sitting help less than they cost. [Five and seven retrievals in a session beat one and three, but with study time held equal, one retrieval per session gave the largest gain](https://doi.org/10.1017/S0272263116000280).
- Personalized review pays. In a semester-long school course, [review scheduled per student raised retention by 16.5% over massed study and 10% over one spacing schedule for everyone](https://doi.org/10.1177/0956797613504302).

On difficulty, FSRS aims at a recall rate. Anki's default is [90% desired retention, with workload rising very quickly above it](https://docs.ankiweb.net/deck-options.html), and the FSRS documentation shows that [workload has a minimum at some retention level, because very low retention means relearning](https://github.com/open-spaced-repetition/fsrs4anki/wiki/The-Optimal-Retention). Duolingo's Birdbrain model [predicts whether a learner will get an exercise right and picks exercises that are neither too hard nor too easy](https://blog.duolingo.com/learning-how-to-help-you-learn-introducing-birdbrain/).

Weak spot: I found no study that compares typing a whole phrase with building it from word tiles or with multiple choice inside a language app. The short-answer result above is the closest, and its material was facts from texts.

### 1.7 New-versus-review balance and review caps

**The principle.** New items create review work, so the rate of new items has a ceiling. A queueing model of the Leitner system, checked in an experiment with human learners, found [a sharp phase transition: past a threshold rate of new items, fewer items are mastered and items pile up in the first box](https://arxiv.org/pdf/1602.07032). The authors frame the whole design problem as [a trade-off between teaching new material and reviewing what was taught](https://arxiv.org/abs/1602.07032).

**Anki.**

| Setting | Default and behavior |
| --- | --- |
| New cards per day | [20](https://github.com/ankitects/anki/blob/main/rslib/src/deckconfig/mod.rs) |
| Maximum reviews per day | [200](https://github.com/ankitects/anki/blob/main/rslib/src/deckconfig/mod.rs). At the limit [no more reviews are shown that day even if more are waiting](https://docs.ankiweb.net/deck-options.html) |
| Reviews relative to new cards | [20 new cards a day lead to roughly 200 reviews a day](https://docs.ankiweb.net/deck-options.html), a factor of 10. I found no primary source for the lower factor of 7 |
| New cards and the review limit | [By default the review limit also applies to new cards, so none are shown once it is reached](https://docs.ankiweb.net/deck-options.html). "New cards ignore review limit" turns that off |
| Advice for a backlog | [Stop introducing new cards until the backlog is cleared, because new cards make it worse](https://docs.ankiweb.net/deck-options.html) |
| Review order with a backlog | Default is due date. For a large backlog the manual recommends [cards most likely forgotten first, which under FSRS is ascending retrievability](https://docs.ankiweb.net/deck-options.html) |
| Easy Days | [Shifts due dates to lighten chosen weekdays, affects future intervals only](https://docs.ankiweb.net/deck-options.html) |

So Anki blocks new cards when the day's review limit is used up, caps reviews, and leaves both switches to the learner.

The FSRS project adds tools for the same problem in its Helper add-on: [Postpone for a large pile after a break, Flatten to spread a backlog over future days under a daily limit, and load balancing to even out reviews per day](https://github.com/open-spaced-repetition/fsrs4anki-helper). FSRS also treats a late review mildly: [a successful overdue review raises stability, up to a limit](https://github.com/open-spaced-repetition/fsrs4anki/blob/main/docs/tutorial.md).

Guidance on review order in a backlog is mixed. The manual says lowest retrievability first. The FSRS author's simulation of 20,000 cards under a cap of 80 reviews a day found that [highest retrievability first cost 2.27 minutes per remembered card against 2.84 for lowest first, easiest cards first was best at 2.16, and due-date order was worst at 3.03](https://github.com/open-spaced-repetition/fsrs4anki/pull/634). He added that [the order only matters when the learner cannot clear the backlog](https://github.com/open-spaced-repetition/fsrs4anki/pull/634). In the same thread he argued that [seeing mostly low-retrievability cards is demotivating for a learner with a large backlog](https://github.com/open-spaced-repetition/fsrs4anki/pull/634).

**Other apps.**

| App | How new and review mix | With a backlog |
| --- | --- | --- |
| Duolingo | [Practice sessions are built into the path, and the post presents practice as forward progress](https://blog.duolingo.com/new-duolingo-home-screen-design) | The path places the practice, so the learner does not decide when to review. In the older skill tree, where learners chose, [many said they practiced instead of learning new material just to keep the tree gold](https://research.duolingo.com/papers/settles.acl16.pdf). When a model made some words decay fast however often they were practiced, learners complained, and [the corrected model raised the share who came back the next day by 12%](https://research.duolingo.com/papers/settles.acl16.pdf) |
| Clozemaster | [A Play round of new sentences includes up to 5 sentences that are ready for review, a separate Review mode has reviews only](https://www.clozemaster.com/faq) | Play keeps serving new sentences. An [optional setting](https://forum.clozemaster.com/t/new-max-reviews-per-collection-per-day-setting/43112) [caps reviews per collection per day and carries the rest to the next day](https://forum.clozemaster.com/t/max-reviews-per-collection-per-day-setting/24330) |
| Memrise | [Each scenario has a Learn part and a Review part, and everything learned appears in Review](https://www.memrise.com/blog/changes-to-the-memrise-app) | The post mentions no gate between the two, the learner picks |
| SuperMemo | Its help recommends that [all new material enter the learning process at once, since Postpone handles overflow, and says the pending queue once used to prevent overload is now little used](http://www.super-memory.com/archive/help16/faq/overload.htm) | [Postpone moves outstanding reviews to a later time when the daily load is too much](https://super-memory.com/help/postpone.htm) |

Three patterns come out of this. Anki holds new material back until reviews are under control. Duolingo and Clozemaster mix a bounded amount of review into sessions that keep bringing new material. SuperMemo and the FSRS Helper keep new material coming and push excess reviews into the future.

**Share of a short session.** I found no experiment that tests what share of a 10-minute session should be new material. What exists is practice: the Anki factor of 10 above, and Clozemaster's default of up to 5 reviews per round of new sentences. The Duolingo paper is the only data on motivation I found. It shows two things: given the choice, many learners repaired decayed skills at the cost of new material, and material that kept decaying despite practice made them come back less.

**Veidi's current rule**, from [`src/domain/planner.ts`](../../src/domain/planner.ts) and [`src/domain/stats.ts`](../../src/domain/stats.ts):

- Order within a session: a sound drill right after a lesson's sound note, learning cards that are due, then either the next lesson or due reviews, then learning cards due within 20 minutes, then extras. Due reviews are picked lowest retrievability first.
- When a lesson may start, reviews go first until half the session's minutes are used, then the lesson starts. With no reviews due it starts at once. The lesson must also fit: at least 60% of its estimated time has to be left. A timed session introduces one lesson (P4).
- There is no cap on reviews. Overdue cards stay due and count as today.
- A lesson may start only if two checks in `lessonStatus` pass. The unit gate: the previous unit is fully introduced and 70% of its items are in review with a stability of 3 days or more. The load check: the largest number of cards due on any of the next 6 days (today's pile is not counted), plus the cards introduced today, plus the lesson's items, must not exceed `dailyCapacity`.
- `dailyCapacity` is the number of reviews that fit into 80% of the median minutes practiced on the active days of the last 14, with a floor of 5 minutes, at the learner's median seconds per answer (floor 4 s, default 10 s). At 10 practiced minutes that is 96 reviews at 5 s, 53 at 9 s and 32 at 15 s.
- When the load check fails, the whole session goes to reviews and extras. No rule bounds how many days in a row that can last.
- Desired retention is 0.9 ([`src/contracts/api.ts`](../../src/contracts/api.ts)), the same as Anki's default.

In the terms above, Veidi is closest to Anki's pattern: it holds lessons back by forecast load. It differs in having no review cap, no tool that spreads a backlog, and no learner choice.

### 1.8 What this means for Veidi

These are the principles the evidence supports. Section 2 measures the units against 1 to 6, sections 3 and 4 use 7 to 9.

1. Choose words by need in A1 situations and by frequency, and do not expect about 500 words to cover open speech (1.1, 1.2).
2. Keep the scope at A1: concrete situations, phrases a learner can use at once, a vocabulary well under 1,500 words (1.2).
3. Teaching phrases is sound, but a single sentence does not teach its words by itself. Each word should come back in several phrases, and a few fixed chunks are worth learning whole (1.3).
4. Order grammar as Estonian courses do: present before past, the three basic case forms with each word from the start, place cases early, past tense late in A1, plural cases after. The partitive needs recycling across many units, not one lesson (1.4).
5. Do not count on cognates. Where a word is international, that helps recognition, and the Estonian equivalent still needs teaching (1.5).
6. Every item should end in typed recall of the Estonian form, with spaced reviews and feedback. Tiles are a step toward that, not a replacement. A few retrievals per item per session are enough (1.6).
7. New material has to be paced to review throughput, or mastery collapses (1.7). The load per lesson and the review work it creates, about ten reviews a day per daily new item at Anki's defaults, are what the pacing rule must keep within the learner's minutes.
8. A backlog is normal after missed days, and the tools the apps use for it are a review cap, spreading reviews over coming days, and a deliberate review order. Guidance on the order is mixed (1.7).
9. Whether new material should stop during a backlog is a design choice the sources split on: Anki's manual says stop, while Duolingo, Clozemaster and SuperMemo keep it coming and bound or postpone the review. The one paper with data on motivation suggests that learners left to repair decay do so at the cost of new material (1.7).

## 2. Unit check

All numbers here come from throwaway scripts that read `content/unit-01.json` to `unit-12.json`: 36 lessons, 472 live items (one more is `removed`), 380 lemmas from the items' `words` plus 16 proper names. A lemma is "new" in the lesson where it first appears in course order. Grammar was counted twice, by `g:` tag and by word form, with each item run through Vabamorf (EstNLTK 1.7.5); the form counts are automatic and a few readings are wrong, so they are used for patterns, not single items. Dialogue and shadow lines carry no `words` and are left out unless said. Coverage against the EKI A1 and A2 lists is described in words only: the counts stay in the gitignored `content/_internal/coverage-learning-design.md` in the main checkout (decision L7). Findings that [`content/pipeline/validation.md`](../../content/pipeline/validation.md) already holds are cited, not repeated. Nothing in `content/` was changed, and no phrase was judged for naturalness.

### 2.1 Findings, ranked

These are suggestions. Content changes are Bjarne's call.

1. **Most words are met in one phrase only** (principle 3). 169 of the 380 lemmas (44%) appear in exactly one item and 80 more in two. Of the 352 lemmas from units 1 to 11, 194 never appear outside their own unit, and 101 of the 196 lemmas from units 1 to 6 are in no item of units 7 to 12. Each unit reuses only 14 to 28% of the earlier lemmas it could draw on. The spaced reviews repeat the item, so the word is practiced, but always in the same sentence, which 1.3 says does not teach the word by itself. The worst clusters: colors and clothes (`c05-3-02` to `c05-3-09`), the higher numbers (`c06-1-01`, `c06-1-02`), place words (`c08-3-01` to `c08-3-11`), feelings and ailments (`c10-2-02` to `c10-2-15`), months and ordinals (`c11-3-01` to `c11-3-16`). Direction: before adding vocabulary, give the single-use words a second and third phrase in later units, and let `pnpm content:check` print single-use lemmas so new units are written against that list.

2. **Lessons get bigger as the material gets harder, and the time model works against big lessons** (principle 7). Lessons have 10 to 13 items in units 1 to 5, 13 to 14 in units 6 to 9 and 15 to 18 in units 10 to 12, while the mean phrase grows from 2.11 words in unit 1 to 4.19 in unit 11. With the app's estimate, at 9 s per answer the 15 lessons with 14 or more items (`u06-3`, `u07-2`, `u08-1`, `u08-2`, `u09-2`, `u09-3` and all of units 10 to 12) cannot start in the 300 s left once reviews had their half. `u11-3` and `u12-3` are estimated at 621 s and 654 s, more than a whole 10-minute session, and that estimate leaves out reading the grammar note (130 to 319 words per lesson). At 15 s no lesson fits and 27 of 36 are estimated at 600 s or more. By Anki's factor of ten reviews per daily new item (1.7), a learner at 9 s has room for 5.3 new items a day, so an 18-item lesson every 3.4 days. Direction: cap lessons near 12 items, or cut units 10 to 12 into four lessons each (new lesson ids, item ids stay). Whether the planner should also bend is section 4.

3. **The key patterns of units 7, 8 and 10 do not come back** (principles 3 and 4). `tahtma` is in 11 items, `pidama` in 5 and `oskama` in 5, all in unit 7. `g:modal-verbs` has 23 items in unit 7 and 2 later (`c09-3-02`, `c09-3-10`), `g:polite-conditional-fixed` 8 and none later. `meeldima` is in 15 items, all in unit 10, and `g:liking` and `g:feelings-states` have 15 items each and none later. `g:place-words` has 12 and none later. `g:genitive-possession` has 9 in unit 8 and 1 later (`c11-3-07`); genitive nouns by form drop from 14 items in unit 8 to 2, 1, 2 and 0 in units 9 to 12. `g:having-adessive` has 14 in unit 9 and 5 later, the with and without endings 9 in unit 6 and 2 later (`c07-3-05`, `c12-1-08`). Direction: units 11 and 12 and the A2 units are the place to say what someone wants, must, has and likes with the new time and past forms.

4. **Place cases and the have construction come late** (principle 4). They are in units 8 and 9 of 12, after infinitives and modal verbs in unit 7. The University of Tartu puts local cases, have and like in its first A1 module and the infinitives in the second, and Keeleklikk has "I am in Tallinn" in chapter 3 and "I have three friends" in chapter 5 of 16, before "I must tidy up" in chapter 7 (1.4). Veidi bridges the gap with marked chunks: ten items use an in, into or from form before unit 8 (`c02-3-04`, `c03-2-06`, `u01-2-04`, `c04-1-04`, `c04-1-05`, `u03-5-04`, `c04-2-02`, `d04-05`, `c04-3-09`, `c05-1-07`) and one uses have before unit 9 (`c07-3-07`, its note points to unit 9). Direction: the prerequisites in `sequence.md` would allow units 8 and 9 before unit 7, and only `c09-3-02` and `c09-3-10` lean on unit 7. The smaller step is more "mul on" chunks in units 3 to 6.

5. **The three basic forms are given for a minority of new nouns** (principle 4). A pattern search finds a note that lists three forms of a word on 45 of 472 items: 11 in unit 5, 10 in unit 6, 7 in unit 8, 8 in unit 9, 8 in unit 12 (verb forms there), 1 in unit 10, none in units 1 to 4, 7 and 11. Of 159 new nouns (by Vabamorf's reading), 32 get such a triple in an item note and 6 more only in a lesson note. Units 10 to 12 bring 53 new nouns and none has its forms in an item note. The search is rough, since notes also give forms in pairs. Direction: the item format has no field for forms, so the note is the only place. Either each new noun's note carries base, genitive and partitive, or a forms field is added to the contract, which is an escalation.

6. **New words are spread unevenly over lessons** (principles 3 and 7). A lesson brings between 3 new lemmas (`u02-2`, `u10-1`) and 21 (`u11-3`). The heavy ones are `u11-3` (21), `u03-3` (20), `u01-1` (19), `u05-3` (18), `u08-3` (17), `u06-1` and `u10-2` (16 each). The third lesson often carries the vocabulary: 5, 10, 20 in unit 3, 7, 11, 18 in unit 5, 10, 7, 17 in unit 8, 15, 6, 21 in unit 11. `u05-3` has 1.8 new lemmas per item. Direction: move items between a unit's lessons so that grammar-heavy lessons are word-light and no lesson passes about 12 new lemmas.

7. **Clock and weekdays wait until unit 11** (principle 1). Asking for and giving the time, the day and the date is one of the A1 situations in [`content/pipeline/research.md`](../../content/pipeline/research.md). `kell` first appears in `u11-1` and the weekdays in `c11-1-10` to `c11-1-13`. Unit 11 is also the heaviest unit: 48 items, 42 new lemmas, 22 of them used once. Direction: clock times and weekdays could follow the numbers in unit 6, with dates and ordinals left in unit 11.

8. **Some A1 situations are thin** (principle 1). `t:transport-directions` has 8 items, all in unit 8 (`u04-4-07`, `d05-02`, `d05-01`, `c08-3-08`, `d06-05`, `c08-3-09`, `c08-3-10`, `c08-3-11`), and no item's English mentions a ticket, left, straight on, an address, spelling or medicine. `t:health` has 10 items with one pharmacy sentence (`c08-3-11`). `t:holidays` and `t:weather` have 24 items each. Direction: when units are next touched, shift weight from holidays toward getting around and the doctor.

9. **Coverage: the words chosen are A1 words, and much of A1 is still open** (principles 1 and 2). Most of the course's lemmas are on the A1 list, a small part is on the A2 list only, and the rest matches neither file. Counted by use in items, the A1 share is higher still. The larger part of the A1 list is not yet used in units 1 to 12, and among the large word classes the gap is widest for nouns. Units 5 and 6 have the highest share of new lemmas on the A1 list, units 2 and 12 the lowest. Words that are on the A2 list only cluster in unit 11 (mostly `u11-3`), unit 8 and unit 10 (`u10-2`). Unit 9 has the largest share of new lemmas outside both lists, unit 1 the largest share of all lemmas used. The list files are an incomplete parse, and some of the course's most used words match neither file, so "outside both lists" does not mean beyond A2. Numbers: `content/_internal/coverage-learning-design.md`.

10. **Topic tags are missing on 60 items** (measurement). Units 3 (13 items), 5 (11) and 2 (8) have the most. The planner reads an item's first `t:` tag to avoid two reviews in a row on one topic, so these items never count as a topic. `t:survival`, `t:social` and `t:culture-events` are used in A1 items and are not among the A1 topics of `curriculum.md`. 16 items have no `g:` tag. Direction: a tagging pass, no wording changes.

11. **A few items teach three words at once or are very long** (principles 3 and 6). Eleven items bring three or four new lemmas, among them the number rows `u05-1-01`, `u05-1-02`, `c06-1-01` and `c06-1-02`, and `c11-3-11` with four new lemmas in seven words. `c03-3-01` is the longest item in the course at 10 words, a phone number typed as words. Direction: one new number per phrase where a number matters, and a shorter phone number.

What is good and should stay:

- **Phrases first, and short.** 459 of 472 items are phrases, the mean is 3.57 words, and one item is longer than 8 words. 432 items have a gap word. The 13 single words are greetings, yes and no, and two numbers (principles 3 and 6).
- **The grammar order matches the courses in 1.4 apart from finding 4.** Every `g:` tag first appears in the unit `curriculum.md` gives it, none earlier. By form, the past is only in unit 12 (28 items), there is no perfect, and the one plural case form (`c11-3-14`) and the one terminative (`c12-3-18`, in `validation.md`) are greetings.
- **The partitive is recycled.** By form it is in 17 items in unit 6 and then in 7, 2, 5, 9, 8 and 8 items in units 7 to 12, 39 of 264 items, and it appears as a chunk in 8 greetings and phrases of unit 1. Unit 8 is the weak spot. Fewer of these items carry `g:partitive-uses` (18 after unit 6), which `validation.md` noted for unit 6.
- **Questions, negation and commands keep coming.** `g:questions` is in every unit from 3 on (49 items after unit 3), `g:negation` in 13 later items, `g:imperative` in 14.
- **The everyday verbs practiced in unit 4 travel.** `tulema`, `minema`, `elama`, `ootama`, `õppima` and `töötama` each appear in 4 to 7 units.
- **The past tense builds on known verbs.** 19 of the 23 verbs used in a past form in unit 12 were introduced in an earlier unit.
- **Survival phrases come first**, and the scope is A1: 380 lemmas, well under the 1,500 of principle 2.
- **Units 9 and 12 consolidate.** 82% and 78% of the lemma uses in their items are words from earlier units.

Lessons by item count, with the app's estimate (60 s + items × (15 s + 2 answers)). A lesson may start when 60% of the estimate fits into what is left of the session.

| Items | Lessons | Estimate at 5 s | at 9 s | at 15 s | 60% at 5 s | 60% at 9 s | 60% at 15 s |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 10 | `u02-2`, `u04-3`, `u05-1`, `u05-3` | 310 s | 390 s | 510 s | 186 s | 234 s | 306 s |
| 11 | `u01-3`, `u02-3`, `u03-2`, `u04-1`, `u04-2` | 335 s | 423 s | 555 s | 201 s | 254 s | 333 s |
| 12 | `u01-2`, `u02-1`, `u03-1`, `u03-3`, `u05-2` | 360 s | 456 s | 600 s | 216 s | 274 s | 360 s |
| 13 | `u01-1`, `u06-1`, `u06-2`, `u07-1`, `u07-3`, `u08-3`, `u09-1` | 385 s | 489 s | 645 s | 231 s | 293 s | 387 s |
| 14 | `u06-3`, `u07-2`, `u08-1`, `u08-2`, `u09-2`, `u09-3` | 410 s | 522 s | 690 s | 246 s | 313 s | 414 s |
| 15 | `u10-1`, `u10-2`, `u10-3`, `u11-1`, `u12-2` | 435 s | 555 s | 735 s | 261 s | 333 s | 441 s |
| 16 | `u11-2`, `u12-1` | 460 s | 588 s | 780 s | 276 s | 353 s | 468 s |
| 17 | `u11-3` | 485 s | 621 s | 825 s | 291 s | 373 s | 495 s |
| 18 | `u12-3` | 510 s | 654 s | 870 s | 306 s | 392 s | 522 s |

With 300 s left, 35 of 36 lessons fit at 5 s, 21 at 9 s and none at 15 s. With the whole 600 s (no reviews due) every lesson fits at all three speeds.

### 2.2 The course in numbers

| Unit | Lessons | Items (per lesson) | New lemmas | Mean phrase length | New lemmas back in a later unit | New lemmas in one item only | Grammar tags introduced |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | 3 | 36 (13, 12, 11) | 43 | 2.11 | 31 (72%) | 10 | `g:sounds-alphabet`, `g:sound-length`, `g:no-articles-gender` |
| 2 | 3 | 33 (12, 10, 11) | 22 | 3.33 | 14 (64%) | 8 | `g:olema-present`, `g:pronouns`, `g:formal-informal-address` |
| 3 | 3 | 35 (12, 11, 12) | 35 | 3.77 | 21 (60%) | 10 | `g:questions`, `g:word-order-v2` |
| 4 | 3 | 32 (11, 11, 10) | 22 | 3.28 | 16 (73%) | 6 | `g:verb-present-regular`, `g:negation`, `g:irregular-verb-forms`, `g:imperative` |
| 5 | 3 | 32 (10, 12, 10) | 36 | 3.75 | 13 (36%) | 22 | `g:noun-forms-basic`, `g:plural-nominative`, `g:adjectives-basic` |
| 6 | 3 | 40 (13, 13, 14) | 38 | 3.15 | 13 (34%) | 17 | `g:numbers-cardinal`, `g:partitive-uses`, `g:comitative-abessive` |
| 7 | 3 | 40 (13, 14, 13) | 26 | 4.05 | 15 (58%) | 8 | `g:modal-verbs`, `g:infinitives`, `g:polite-conditional-fixed` |
| 8 | 3 | 41 (14, 14, 13) | 34 | 3.56 | 10 (29%) | 15 | `g:genitive-possession`, `g:inner-place-cases`, `g:short-illative`, `g:place-words` |
| 9 | 3 | 41 (13, 14, 14) | 21 | 3.46 | 7 (33%) | 12 | `g:outer-place-cases`, `g:having-adessive`, `g:pronoun-object-allative` |
| 10 | 3 | 45 (15, 15, 15) | 33 | 3.62 | 10 (30%) | 18 | `g:liking`, `g:feelings-states` |
| 11 | 3 | 48 (15, 16, 17) | 42 | 4.19 | 8 (19%) | 22 | `g:clock-days-months`, `g:time-expressions-cases`, `g:ordinals-dates` |
| 12 | 3 | 49 (16, 15, 18) | 28 | 4.16 | no later unit yet | 21 | `g:future-with-present`, `g:simple-past` |
| All | 36 | 472 | 380 | 3.57 | 158 of 352 (units 1 to 11) | 169 | 35 tags |

Phrase length is in words. Proper names (16) are not counted as lemmas. The later a unit, the fewer units are left for its words to come back in, so the low shares of units 10 and 11 are partly the course's end. Units 5, 6 and 8 are low with seven, six and four units still to come.

### 2.3 Unit 1: Hello and how Estonian sounds

Greetings, thanks and sorry, and the phrases for not understanding, with the alphabet and sound length. Load: `u01-1` 13 items, `u01-2` 12, `u01-3` 11. Nine of the course's 13 single-word items are here and the mean phrase is 2.11 words, the shortest of all units. 19 items have a gap word. It brings 43 new lemmas, the most of any unit, 19 of them in the first lesson. 31 come back in a later unit and 10 are used once (`c01-1-09`, `c01-2-03`, `u01-2-06`, `u01-2-07`, `u01-2-09`, `d01-06`, `d01-07`, `c01-3-01` with two, `u01-2-03`). The three sound tags are on 36 tag uses here and on no later item, which is by design. Eight items already carry a partitive form as a chunk (`validation.md` has the two unmarked ones). Coverage: most lemmas are on the A1 list, and this unit has the largest share of lemmas outside both lists. Finding: 19 new lemmas in the very first lesson is the third-highest of the course (finding 6). The order, survival phrases before any grammar, fits principle 1 and should stay.

### 2.4 Unit 2: Who I am and who you are

Pronouns, `olema`, and sina against teie, in introductions. Load: `u02-1` 12 items, `u02-2` 10, `u02-3` 11. New lemmas: 9, 3 and 10, so `u02-2` is one of the two lightest lessons of the course. The unit reuses 8 of unit 1's 43 lemmas, and 54% of its lemma uses are old words. 14 of its 22 new lemmas come back later. The 8 single-use ones are nationalities, a job and politeness words (`c02-1-01`, `c02-1-02`, `c02-1-03`, `c02-2-05`, `u01-4-01`, `u01-3-09`, `c02-3-06` with two). `g:olema-present` returns in 13 later items, and the pronouns are the most used words of the course (`mina` is in 149 items). Two items are 7 words long (`c02-1-06`, `c02-3-06`; `validation.md` flags their clause joining). Coverage: the unit has one of the lowest shares of new lemmas on the A1 list. Finding: nationality words are taught once and never reused (finding 1).

### 2.5 Unit 3: Asking and answering

Yes/no questions with kas, the question words, numbers 0 to 10, age and classroom questions. Load: `u03-1` 12 items, `u03-2` 11, `u03-3` 12. New lemmas: 5, 10 and 20. `u03-3` is the second-heaviest lesson of the course by new words, and it holds `c03-3-01`, the longest item (10 words). Its number rows `u05-1-01` and `u05-1-02` bring three lemmas each. 21 of 35 new lemmas come back later, 10 are used once (`c03-1-03`, `c03-2-01`, `c03-2-02`, `u05-2-08`, `c03-3-01` with two, `c03-3-03`, `c03-3-04`, `c03-3-05` with two). `g:questions` is the best-recycled tag of the course: 23 items here and 49 later, in every unit. The question words themselves are thinner: `kes` and `millal` are in 3 items each, `kust` in 2, `kuhu` in 1. 13 items have no topic tag. Coverage: most new lemmas are on the A1 list. Findings: split the load of `u03-3` (finding 6), shorten `c03-3-01` (finding 11).

### 2.6 Unit 4: What I do every day

Present tense endings, negation, the irregular verbs and commands. Load: `u04-1` 11 items, `u04-2` 11, `u04-3` 10, with 8, 6 and 8 new lemmas. This is the most even unit and, with unit 5, the smallest (32 items). 16 of 22 new lemmas come back later, the best share of the course (73%), and the verbs carry it: `elama`, `ootama`, `õppima` and `töötama`, new here, each appear in 4 or 5 units, and `tulema` and `minema`, first met in unit 1 and drilled here, in 7. Six lemmas are used once (`u03-5-01`, `u01-4-06`, `d05-05`, `c04-3-01`, `c04-3-02`, `c04-3-09`). `g:negation` returns in 13 later items and `g:imperative` in 14. Six items use an in, into or from form as a chunk before unit 8 (`c04-1-04`, `c04-1-05`, `u03-5-04`, `c04-2-02`, `d04-05`, `c04-3-09`), which is the bridge named in finding 4. `c04-1-04` is 8 words long. Coverage: most new lemmas are on the A1 list. No finding of its own. This unit is the model for load and recycling.

### 2.7 Unit 5: Things, plurals and describing

Noun stems, the plural in -d, adjectives, colors and clothes. Load: `u05-1` 10 items, `u05-2` 12, `u05-3` 10, with 7, 11 and 18 new lemmas. `u05-3` has the densest vocabulary of the course, 1.8 new lemmas per item. Recycling is the weakest of the early units: 13 of 36 new lemmas come back later, only 2 within the next two units, and 22 are used once. Every color and most clothes are in one item (`c05-3-02` to `c05-3-09`), as are `c05-1-08`, `u02-5-07`, `u02-5-04`, `c05-2-06`, `c05-2-07`, `u06-3-04`, `d03-07` and `c05-3-01`. `g:adjectives-basic` has 20 items here and 2 later, `g:plural-nominative` 15 and 5, `g:noun-forms-basic` 4 and none. `t:clothes-colours` has 8 items here and 1 in unit 10. Notes with three forms start here (11 items), as base, stem and plural. 11 items have no topic tag. Coverage: with unit 6 the highest share of new lemmas on the A1 list. Finding: the words are the right ones and they are dropped at once (finding 1).

### 2.8 Unit 6: Numbers, prices and food

Numbers 11 to 100, prices, the partitive, and with and without. Load: `u06-1` 13 items, `u06-2` 13, `u06-3` 14, with 16, 15 and 7 new lemmas. `u06-3` is the first lesson that does not fit the 300 s at 9 s. 13 of 38 new lemmas come back later and 17 are used once: number rows and prices (`c06-1-01` with three, `c06-1-02`, `u05-2-04`, `c06-1-03`, `u05-2-05`, `u05-3-04`), `u05-2-07` with two, `u02-5-01`, `u02-3-04`, `c06-2-03`, `u02-4-07`, `u07-2-07`, `u02-3-07`, `u07-2-08`. The partitive is the unit's success: 15 tagged items here, 18 tagged in later units, and by form it stays in every later unit. With and without do less well: 9 tagged items here, 2 later (`c07-3-05`, `c12-1-08`), and no later item has a without form. `g:numbers-cardinal` returns in 6 items (units 10 and 11). Ten notes give three forms. Coverage: nearly all new lemmas are on the A1 list, the highest share of the course. Finding: the numbers 13 to 15 and 40 exist only inside list items (finding 11).

### 2.9 Unit 7: Wanting, being able, having to

The da-infinitive, the modal verbs, and the fixed polite forms, in free time, cafe and phone situations. Load: `u07-1` 13 items, `u07-2` 14, `u07-3` 13, with 10, 8 and 8 new lemmas. All 40 items have a gap word and the mean phrase is 4.05 words, a jump from 3.15 in unit 6. 15 of 26 new lemmas come back later, 8 are used once (`c07-1-10`, `c07-3-01`, `u07-2-02`, `u07-2-04`, `c07-3-06`, `c07-3-08`, `c07-3-09` with two). The unit reuses a lot: 67% of its lemma uses are earlier words and the partitive is in 7 items. Its own grammar does not travel: `tahtma` (11 items), `pidama` (5) and `oskama` (5) appear in no other unit, `saama` in 2 later items, `g:polite-conditional-fixed` in none, `g:infinitives` in 6 (units 10 and 12). `c07-3-07` uses have ahead of unit 9 as a marked chunk, which is fine. Coverage: the unit looks weaker in the internal file than it is, because of the list-file gaps. Finding: want, can and must need phrases in units 8 to 12 (finding 3).

### 2.10 Unit 8: My home and my town

The genitive, in, into and out of, the short into form, and place words. Load: `u08-1` 14 items, `u08-2` 14, `u08-3` 13, with 10, 7 and 17 new lemmas. Neither of the first two lessons fits the 300 s at 9 s. 10 of 34 new lemmas come back later (29%) and 15 are used once: `u06-2-05`, `c08-1-08`, `c08-2-02`, `d05-02`, `c08-2-06`, `c08-3-01`, `c08-3-02`, `c08-3-03`, `c08-3-05`, `c08-3-06` with two, `d06-05`, `c08-3-10`, `c08-3-11` with two. The in and into forms return well by the end: 17 items here, none in unit 9, 2 in unit 10, 6 in unit 11, 25 in unit 12. The genitive and the place words do not (finding 3). All 8 transport and directions items of the course are in this unit (finding 8). The partitive almost drops out: Vabamorf reads two forms as partitive and both look like into forms. Coverage: most lemmas are on the A1 list, and the unit has the second-largest group of A2-only words. Finding: this is where place cases start, two-thirds through A1 (finding 4).

### 2.11 Unit 9: Places, people and what I have

On, onto and off, the have construction, and pronouns as objects. Load: `u09-1` 13 items, `u09-2` 14, `u09-3` 14, with 9, 6 and 6 new lemmas. It has the fewest new lemmas of any unit (21), 21 of its 41 items bring none, and 82% of its lemma uses are earlier words, the highest share of the course. That makes it a consolidation unit in vocabulary while the grammar is new. 7 of 21 new lemmas come back later and 12 are used once (`c09-1-03`, `c09-1-04` with two, `c09-1-12`, `c09-2-02`, `c09-2-08`, `c09-2-09`, `c09-2-12`, `c09-2-14`, `c09-3-03`, `c09-3-12` with two). `g:having-adessive` has 14 items here and 5 later (`c10-2-01`, `c10-2-12`, `c11-1-08`, `c11-2-06`, `c12-1-06`). The on and at forms on nouns return in units 11 and 12 (16 and 17 items) through time expressions. No item uses an in, into or from form, one unit after they were taught. Coverage: the largest share of new lemmas outside both lists, and none on the A2 list only. Findings: have is thin after this unit (finding 3), and unit 8's forms get no practice here.

### 2.12 Unit 10: Likes, feelings and the weather

Mulle meeldib, states with mul on, and weather. Load: three lessons of 15 items each, the first unit where no lesson fits the 300 s at 9 s. New lemmas: 3, 16 and 14. `u10-1` is a pattern lesson on known food and activity words, which is the kind of reuse finding 1 asks for. `u10-2` and `u10-3` then bring 30 new lemmas. 10 of 33 come back later and 18 are used once: `c10-1-15`, twelve items of `u10-2` (`c10-2-02` to `c10-2-06`, `c10-2-08`, `c10-2-10` to `c10-2-15`), and `c10-3-05`, `c10-3-08`, `c10-3-12`, `c10-3-13` with two. `meeldima` (15 items), `g:liking` and `g:feelings-states` (15 items each) do not appear in units 11 or 12. The partitive is in 9 items. `t:health` has 9 items here, and none of the 18 new nouns has its three forms in a note. Coverage: most lemmas are on the A1 list, with a cluster of A2-only and unlisted words in `u10-2` and `u10-3`. Findings: liking needs phrases in units 11 and 12 (finding 3), and health is thin for an A1 situation (finding 8).

### 2.13 Unit 11: Time, days and dates

The clock, weekdays, months, time expressions with place cases, ordinals and dates. Load: `u11-1` 15 items, `u11-2` 16, `u11-3` 17, the heaviest unit so far with 48 items and 42 new lemmas (15, 6, 21). `u11-3` is estimated at 621 s at 9 s. Only 8 new lemmas come back in unit 12, and 22 are used once: `c11-1-04`, `c11-1-05`, `c11-1-06`, `c11-1-12`, `c11-1-13`, `c11-2-04`, `c11-2-16`, and in `u11-3` the items `c11-3-01`, `c11-3-02`, `c11-3-04`, `c11-3-06` to `c11-3-12` and `c11-3-16`. `c11-3-11` alone brings four new lemmas. `g:ordinals-dates` (13 items) does not return, `g:clock-days-months` returns in 2 items. The unit recycles earlier grammar well: on and at forms on nouns in 16 items, in forms in 6, the partitive in 8. Coverage: most lemmas are on the A1 list, and this unit has the most A2-only words, most of them in `u11-3`. Findings: the clock comes late for its use (finding 7), and `u11-3` is too big in items and in words (findings 2 and 6).

### 2.14 Unit 12: Plans and what happened

Plans with the present tense, the simple past, and a postcard. Load: `u12-1` 16 items, `u12-2` 15, `u12-3` 18, the largest unit (49 items) with the largest lesson. `u12-3` is estimated at 654 s at 9 s and is the one lesson that does not fit the 300 s even at 5 s. It also carries the irregular past forms (6 items tagged `g:irregular-verb-forms`). New lemmas: 10, 8 and 10, plus 6 proper names. 22 items bring no new lemma and 78% of lemma uses are earlier words. It is the best recycling unit for grammar: in, into and from forms in 25 items, on and at forms in 20, the partitive in 8, and 19 of the 23 verbs in a past form are known from earlier units. All 28 past items are in `u12-2` and `u12-3`, which fits past late in A1. 21 of its 28 new lemmas are used once, and nothing of this unit is recycled until A2 units exist. Coverage: one of the lowest shares of new lemmas on the A1 list. Findings: split `u12-3` (finding 2), and plan the first A2 units to reuse unit 12's words and the past.

## 3. Backlog simulation

[`scripts/simulate-learner.ts`](../../scripts/simulate-learner.ts) lets 18 synthetic learners practice for 12 weeks. It drives the app's own session controller, planner, reducer and FSRS on a simulated clock, so the events are the ones the app would log. Run it with `pnpm tsx scripts/simulate-learner.ts` (add `--summary` for the tables below only). The output is the same on every run.

### 3.1 Inputs

| Input | Value |
| --- | --- |
| Learners | accuracy 70, 85 or 95%, times 5 s (fast), 9 s (typical) or 15 s (slow) per answer, times two schedules |
| Schedules | `daily`: every day. `gaps`: Saturday and Sunday off every week |
| Length | 84 days from Monday 2026-06-01, one 10-minute session per practiced day at 19:00, `offsetMin` 180, no "keep going" round |
| Course | the real content: 12 units, 36 lessons, 472 items |
| Answers | each takes the profile's seconds, as `data.ms` and on the clock. A hit is graded `ok` and rated Good (Hard for a tile answer after a fallback), never Easy. A miss is `wrong`, rated Again. Tiles or typing as the reducer's `inputMode` says |
| Other activities | a lesson intro takes 60 s + 15 s per item, a sound pick and a dialogue question the profile's seconds per answer, right with the profile's accuracy |
| Randomness | seed 20261001, per profile FNV-1a of the seed and the profile name into mulberry32 |
| Gap | the longest run of calendar days without a new lesson while lessons remain. Days off count. Starved means more than 7 |

The time model holds: on day 3 the three 85% daily learners show `secPerReview` 5, 9 and 15 and a `dailyCapacity` of 96, 53 and 32, which is 10 minutes at 80%, not the 5-minute floor (48, 26, 16). A lesson costs reviews: `acc85-typical-daily` does 10 reviews on day 7, when `u02-3` starts, and 35 on day 8 without a lesson.

What the model leaves out: a learner's accuracy is the same for every card on every day. A real learner gets better at a card with each repetition, so the 70% learners are a pessimistic case, somebody who misses three answers in ten forever. Nobody quits, nobody uses "keep going", and every session is 10 minutes.

### 3.2 Before the change

Gate, load and ok days are practiced days without a new lesson while lessons remain, by what `lessonStatus` said when the session started.

| Profile | Lessons started | Last lesson on day | Longest gap | Starved | Gate days | Load days | Ok days | Most cards due | Reviews per day |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `acc70-fast-daily` | 3 | 3 | 81 | yes | 81 | 0 | 0 | 16 | 28.9 |
| `acc70-fast-gaps` | 3 | 3 | 81 | yes | 57 | 0 | 0 | 28 | 27.4 |
| `acc70-typical-daily` | 6 | 9 | 75 | yes | 78 | 0 | 0 | 35 | 29.0 |
| `acc70-typical-gaps` | 3 | 3 | 81 | yes | 57 | 0 | 0 | 24 | 26.3 |
| `acc70-slow-daily` | 3 | 5 | 79 | yes | 79 | 0 | 2 | 17 | 17.5 |
| `acc70-slow-gaps` | 3 | 4 | 80 | yes | 56 | 0 | 1 | 22 | 18.1 |
| `acc85-fast-daily` | 36 | 51 | 2 | no | 14 | 0 | 1 | 85 | 50.1 |
| `acc85-fast-gaps` | 36 | 65 | 3 | no | 10 | 0 | 1 | 98 | 42.7 |
| `acc85-typical-daily` | 36 | 76 | 6 | no | 18 | 0 | 22 | 59 | 26.6 |
| `acc85-typical-gaps` | 33 | 80 | 4 | no | 12 | 0 | 15 | 81 | 23.4 |
| `acc85-slow-daily` | 26 | 83 | 8 | yes | 18 | 4 | 36 | 34 | 16.3 |
| `acc85-slow-gaps` | 22 | 82 | 8 | yes | 9 | 0 | 29 | 46 | 15.5 |
| `acc95-fast-daily` | 36 | 40 | 1 | no | 4 | 0 | 0 | 40 | 35.6 |
| `acc95-fast-gaps` | 36 | 54 | 3 | no | 4 | 0 | 0 | 85 | 36.7 |
| `acc95-typical-daily` | 36 | 50 | 2 | no | 7 | 0 | 7 | 53 | 24.0 |
| `acc95-typical-gaps` | 36 | 72 | 4 | no | 6 | 0 | 10 | 49 | 21.4 |
| `acc95-slow-daily` | 35 | 81 | 4 | no | 12 | 7 | 30 | 33 | 13.5 |
| `acc95-slow-gaps` | 30 | 82 | 4 | no | 8 | 0 | 22 | 36 | 12.3 |

Four of the nine daily learners starve, and so do four of the nine with days off. Three things hold lessons back, and the review backlog in the plain sense (too many cards due) is the smallest of them.

1. **The unit gate.** The 70% learners never get past unit 1, one reaches unit 2. With three misses in ten, fewer than 70% of a unit's items ever hold a stability of 3 days at the same time: the ready count hovers at 11 to 17 of the 26 needed. They are gated on 56 to 81 days. Their pile is small (16 to 35 cards due at most) and on gate days the fast ones run out of things to do after 4 to 8 minutes.
2. **The lesson does not fit.** When a lesson may start, reviews go first for half the session, and the lesson then needs 60% of its estimated time in what is left. At 15 s per answer no lesson fits into the remaining 300 s, at 9 s the 15 lessons with 14 or more items don't (section 2.1, finding 2). Such a learner gets a lesson only on a day when the due cards run out early. These are the ok days: 22 to 36 for the typical and slow learners at 85 and 95%. `acc85-slow-daily` goes days 60 to 67 without a lesson this way.
3. **The load check.** It blocks only slow learners (capacity 32), on 4 to 7 days, from unit 5 on.

A learner at 85 or 95% who answers in 5 or 9 s is fine: all 36 lessons in 40 to 76 days, longest gap 1 to 6 days. `acc95-fast-daily` finishes the course on day 40, almost a lesson a day.

### 3.3 After the change

With the lesson floor of section 4 (after 5 practiced days without a new lesson, the next session starts with one):

| Profile | Lessons started | Last lesson on day | Longest gap | Starved | Gate days | Load days | Ok days | Most cards due | Reviews per day |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| `acc70-fast-daily` | 16 | 79 | 5 | no | 68 | 0 | 0 | 46 | 46.8 |
| `acc70-fast-gaps` | 13 | 82 | 9 | yes | 47 | 0 | 0 | 74 | 44.5 |
| `acc70-typical-daily` | 24 | 82 | 5 | no | 47 | 0 | 13 | 107 | 27.6 |
| `acc70-typical-gaps` | 17 | 78 | 9 | yes | 39 | 0 | 4 | 95 | 25.8 |
| `acc70-slow-daily` | 16 | 80 | 5 | no | 42 | 2 | 24 | 67 | 17.5 |
| `acc70-slow-gaps` | 13 | 81 | 9 | yes | 32 | 1 | 14 | 67 | 16.3 |
| `acc85-fast-daily` | 36 | 51 | 2 | no | 14 | 0 | 1 | 85 | 50.1 |
| `acc85-fast-gaps` | 36 | 65 | 3 | no | 10 | 0 | 1 | 98 | 42.7 |
| `acc85-typical-daily` | 36 | 74 | 5 | no | 20 | 0 | 18 | 60 | 26.3 |
| `acc85-typical-gaps` | 33 | 80 | 4 | no | 12 | 0 | 15 | 81 | 23.4 |
| `acc85-slow-daily` | 27 | 79 | 5 | no | 20 | 5 | 32 | 42 | 16.3 |
| `acc85-slow-gaps` | 22 | 81 | 7 | no | 9 | 0 | 29 | 46 | 15.3 |
| `acc95-fast-daily` | 36 | 40 | 1 | no | 4 | 0 | 0 | 40 | 35.6 |
| `acc95-fast-gaps` | 36 | 54 | 3 | no | 4 | 0 | 0 | 85 | 36.7 |
| `acc95-typical-daily` | 36 | 50 | 2 | no | 7 | 0 | 7 | 53 | 24.0 |
| `acc95-typical-gaps` | 36 | 72 | 4 | no | 6 | 0 | 10 | 49 | 21.4 |
| `acc95-slow-daily` | 35 | 81 | 4 | no | 12 | 7 | 30 | 33 | 13.5 |
| `acc95-slow-gaps` | 30 | 82 | 4 | no | 8 | 0 | 22 | 36 | 12.3 |

No daily learner starves: the longest gap of any daily profile is 5 days. The 70% daily learners go from 3 to 6 lessons in 12 weeks to 16 to 24. Nine rows are unchanged to the digit: all six at 95%, both fast ones at 85% and `acc85-typical-gaps`. They never waited 5 practiced days.

Three things the after table also shows, none of them hidden by the rule:

- **Three learners with weekends off still show 9 days**, all at 70%. The floor counts practiced days. A lesson started on a Friday is followed by two days off, five practiced days and two more days off, so the next one comes on the Monday after, 9 calendar days later. From any other weekday it is 7. The plan's bar is for learners who practice every day.
- **The 70% learners now carry a pile.** In the last week `acc70-typical-daily` starts its sessions with 45 to 107 cards due against a capacity of 53, and `acc70-slow-daily` with 37 to 67 against 32. `acc70-fast-daily` stays at 33 to 44 against 96. The floor trades "no new lessons" for "a pile that is not cleared" for a learner who keeps missing three in ten, which is the ceiling of 1.7 showing itself.
- **A slow learner's lesson day is close to a day without reviews.** On the days the floor starts a lesson, `acc70-slow-daily` does 0 to 6 reviews (mean 2.2, against 20.8 on days without a lesson) and `acc85-slow-daily` 1 to 3, because at 15 s per answer the lesson takes most of the 10 minutes. The floor fires 12 times in 84 days for the first and 3 times for the second.

## 4. Decision

**The bar.** New lessons starve when a learner who practices every day goes more than 7 days in a row without a new lesson while lessons remain. By that bar four of nine daily profiles starve today (3.2), so the planner changes.

**Answers to the two questions.**

1. The unit design is sound in what the evidence can judge: phrases first, typed recall at the end, grammar in the order Estonian courses use, A1 scope. It is not yet the most efficient version of itself. The three things that would help most are recycling words into later phrases, smaller lessons in units 6 to 12, and bringing the patterns of units 7, 8 and 10 back (2.1, findings 1 to 3). Those are content changes and stay with Bjarne.
2. A learner at 85% or better who answers in under 10 s keeps getting lessons. A weaker or slower learner does not, and the cause is mostly the unit gate and the fit rule, less the pile of due cards.

**Options compared.**

| Option | What it would do here | Verdict |
| --- | --- | --- |
| Review cap per session | Reviews already stop at half the session when a lesson is waiting. The starved learners are not short of review time: the 70% ones are held by the gate with small piles, the slow one by a lesson that does not fit the other half | Does not reach the cause |
| Load-based pacing | Exists as the load check. It blocks on 4 to 7 days and only slow learners. Making it stricter means fewer lessons, looser changes almost nothing | Does not reach the cause |
| "Review only" or "New lesson" choice on home | Hands the pacing decision to a beginner. Where learners could choose, many repaired decay at the cost of new material (1.7, Duolingo). It needs new UI and copy, and a lesson chosen on home would still have to pass the gate | Not needed, and the evidence is against it |
| A guaranteed new lesson every N days | One rule that covers all three causes, in `lessonStatus`, so home and the session agree without a UI change | Chosen |

**The rule.** After 5 practiced days without a new lesson, the next lesson is overdue: it may start whatever the unit gate and the load check say, and it opens the session, before carried-over learning cards and before reviews. Everything else stays: one lesson per timed session (P4), the fit rule (a 5-minute session still gets a lesson only when it fits, as decided in blocked.md "09 five-minute lessons"), and a lesson that is not overdue waits for the gate, the load check and the reviews' half as before. The rule lives in `lessonStatus` in [`src/domain/stats.ts`](../../src/domain/stats.ts), the order in `planNext` in [`src/domain/planner.ts`](../../src/domain/planner.ts). P4 in [`docs/decisions.md`](../decisions.md) has the sentence.

**Why this one.**

- It is the smallest change that meets the bar. The gate, the load check and the reviews-first order keep doing their work on every day the learner is not stuck, and the nine profiles that were never stuck come out identical.
- It follows the split in the sources (1.8, principle 9). Anki holds new material back, Duolingo, Clozemaster and SuperMemo keep it coming and bound the review. A floor of one lesson per six days is far below any app's default rate (Anki's is 20 new cards a day) and far below the ceiling of 1.7, so it keeps the Anki-like caution and removes the dead end.
- Practiced days, not calendar days. Somebody back from a three-week break has a real backlog, and the Anki manual's advice for that is reviews first (1.7). A calendar rule would open that first session with a new lesson. Days off do not count toward the 5.
- The lesson goes first because otherwise it would not happen. With reviews or carried-over learning cards ahead of it, a slow learner's lesson fails the fit rule on the very day it is overdue. That was tried: `acc70-slow-daily` still had a gap of 8.
- Why 5: with the lesson on the sixth practiced day, a daily learner's gap is 5, inside the bar with room for a stricter one.

**What it costs**, from 3.3: a learner who keeps missing three answers in ten now builds a pile above the daily capacity, a slow learner's overdue-lesson day has almost no reviews, and with weekends off the gap can reach 9 calendar days.

**For Bjarne to judge.**

- A stricter bar or a different number. The constant is `LESSON_FLOOR_PRACTISED_DAYS` in `stats.ts`, and the simulation answers a change in 12 seconds. Both smaller values were run:

  | Floor | Longest gap, daily | Longest gap, weekends off | Most cards due, `acc70-fast-daily` | `acc70-typical-daily` | `acc70-slow-daily` |
  | --- | --- | --- | --- | --- | --- |
  | 5 (built) | 5 | 9 | 46 | 107 | 67 |
  | 4 | 4 | 6 | 114 | 121 | 101 |
  | 3 | 3 | 5 | 161 | 136 | 152 |

  A floor of 4 brings every one of the 18 profiles inside 7 days, and the price is a larger pile for the 70% learners. 5 was built because it meets the plan's bar with the smaller pile.
- The unit gate itself. At a steady 70% it never opens, with or without the floor, and the floor is what moves such a learner on. Whether 70% of a unit at 3 days of stability is the right gate is a product question this plan did not touch.
- Lesson size (2.1, finding 2). Lessons near 12 items would fit a typical learner's half session in every unit, and the fit rule would hold back far fewer lessons. That is the content-side fix for the same problem.
- `docs/product.md` still describes the adaptation without the floor ("new lessons only when the reviews fit the learner's measured daily capacity, unit gate"). It is outside this plan's paths, so the sentence there is not updated.

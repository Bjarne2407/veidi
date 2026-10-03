# 55 Erasmus content: units 1 to 12 for the autumn semester in Tartu

Decided with Bjarne on 2026-10-03 (decision P18). Not started.

coder `opus` per unit, validation in fresh `general-purpose` Opus sessions
(as C9). Depends on nothing open. Branches `pr/55-a-docs`, then
`pr/55-unit-NN`, so `planIdFromBranch` reads plan 55.

## Why

The A1 course (units 1 to 12) teaches the right grammar in the right
order, but its people and places belong to an adult expat: colleagues,
meetings, a son, a doctor's appointment, a vacation from work. Germany
never appears, and neither do lecture, library, dorm, sauna or
"Cheers!". The first users are Erasmus students in Tartu in the autumn
semester (October to January). Germans are the biggest group, but
learners come from all over Europe, the Americas and further away. This plan
keeps every unit's grammar, lesson order and size, and swaps the
situations, the example people and the topic words for Erasmus life:
university, dorm, the supermarket, parties, first contacts with
Estonians, and the season from Halloween to New Year.

## What stays

- Every unit's grammar points, goal wording where it still fits, lesson
  ids and lesson order. Grammar notes keep their explanations; only the
  examples that name old situations change.
- Item ids never change and never disappear (C9 shared rules). A
  replaced item stays with `removed: true`; the new one gets a new id.
  Lessons stay at 13 live items or fewer.
- American English (P14), English as the course language, the content
  pipeline (`docs/content.md`): every sentence written by a fresh unit
  session, checked by a fresh validation session.
- Items that already fit a student stay as they are. This is a retheme,
  not a rewrite: roughly 4 to 9 of each unit's 33 to 52 items change.

## Decided (2026-10-03)

1. **Every country, Germany a little more.** No "For German speakers"
   notes; grammar and sound notes keep comparing with English only.
   Germany may appear somewhat more often than any single other country
   (it is where most first users come from), but never as the default:
   across units 1 to 12 at most a third of the nationality and
   home-country mentions are German, and the rest spread over Europe
   (France, Italy, Spain, the Netherlands, Poland, Finland …), the
   Americas and beyond (the US, Mexico, Brazil, Japan, India …).
2. **Halloween** is the dorm party in unit 5 (what students actually
   do). Estonians don't traditionally celebrate it; their costume days,
   *mardipäev* (10 Nov) and *kadripäev* (25 Nov), are the Estonian dates
   in unit 11.
3. **Spring semester.** Independence Day (24 Feb) and *jaanipäev* (June)
   are marked `removed: true` here and restored for the spring cohort
   later, with the same ids.
4. **No brand names.** Supermarket phrases use the generic *pood*, no
   chain names.

## Timing

A learner who starts now meets about one new lesson a day, so the order
of the unit PRs follows the calendar:

| Units | Holds | Merged by |
|---|---|---|
| 1 to 5 | arrival, dorm, uni, Halloween party (unit 5) | 2026-10-20 |
| 6 | supermarket, bar, Christmas market | 2026-11-08 |
| 7 to 12 | parties and sauna, town, winter, holidays, trips home | 2026-11-29 |

Beta learners who already finished a changed lesson get its new items as
due review cards (reducer "case 1", `src/domain/reducer.content-change.test.ts`)
and lose the removed ones. Keeping changes to a few items per lesson
keeps that burst small.

## Cast

Rotating names from many countries, so no nationality is the default
learner: Lena and Jonas (Germany), Marie (France), Giulia and Matteo
(Italy), Pablo (Spain), Sanne (Netherlands), Kasia (Poland), Emily (the
US), Ana (Brazil), plus Hana (Japan), who stays. Estonians: Liis, Kadri,
Kertu, Mart, Siim, Katrin; Mari Tamm stays the teacher.
`scripts/content/morph/names.txt` gets every new name.

## Unit changes

The Estonian below is a draft for the unit session to start from, not
final text. The unit session writes its own lines, adds tags, `words`,
three-forms notes, cloze and hints, and validation checks every line as
usual. Items marked ⚑ carry a fact or form validation must confirm.

### Unit 1: Hello and how Estonian sounds

Situations: u01-1 arriving at your student dorm in Tartu and greeting
the person at the desk; u01-2 being polite at the dorm desk; u01-3 the
desk clerk talks fast. Free slots used: 2 in u01-1 (u01-2 and u01-3 are full).

| Change | Estonian | English |
|---|---|---|
| add u01-1 | Tere tulemast Tartusse! | Welcome to Tartu! |
| add u01-1 | Terviseks! | Cheers! / Bless you! |
| Jah, palun. (u01-3) → | Kas te räägite saksa keelt? | Do you speak German? (polite) |

Dialogue "At the dorm desk": Liis and Lena instead of Liis and Sam,
lines otherwise as now.

### Unit 2: Who I am and who you are

Situations: u02-1 orientation day, you sit next to another exchange
student; u02-2 the Estonian course starts (as now); u02-3 the welcome
party: who is from where.

| Change | Estonian | English |
|---|---|---|
| Ma olen kanadalane. → | Ma olen sakslane. | I'm German. |
| Ma olen arst. → | Ma olen vahetusüliõpilane. | I'm an exchange student. |
| Ma olen pärit Austraaliast. → | Ma olen pärit Saksamaalt. | I'm from Germany. (the -maa → -lt note moves here) |
| Ta on pärit Iirimaalt. → | Ta on pärit Itaaliast. | He / She is from Italy. |
| Mina olen inglane, aga tema on šotlane. → | Mina olen prantslane, aga tema on itaallane. | I'm French, but he's / she's Italian. |
| add u02-3 | Me oleme kõik vahetusüliõpilased. | We're all exchange students. |

"Ta on ameeriklane." stays. Dialogue "Orientation day": Lena (Germany)
and Pablo (Spain) instead of Tom and Priya; "Mina olen arst" becomes "Mina olen ka
vahetusüliõpilane"; Mari Tamm's lines stay.

### Unit 3: Asking and answering

Situations: u03-1 collecting your key at the dorm office, the clerk
checks your details; u03-2 first day on campus: who people are, where
the library is, when the lecture is; u03-3 the dorm form: phone number,
room number.

| Change | Estonian | English |
|---|---|---|
| See on minu kolleeg Ahmed. → | See on minu toakaaslane Jonas. | That's my roommate Jonas. |
| See on sõnaraamat. → | See on raamatukogu. | It's the library. |
| Millal on eksam? → | Millal on loeng? | When is the lecture? |
| Eksam on homme. → | Loeng on homme. | The lecture is tomorrow. |
| Mul on üks väga lahke kolleeg. → | Mul on üks väga lahke toakaaslane. | I have one very kind roommate. |
| Mul on number kolm. → | Minu tuba on number kolm. | My room is number three. |

"Homme on eksam." stays (the V2 example). Dialogue "At the dorm office":
Kadri and Jonas; "Kas te olete tudeng? / Ei, ma olen arst" becomes
"Jah, ma olen vahetusüliõpilane"; "Millal on trenn?" becomes "Kus on
köök?".

### Unit 4: What I do every day

Situations: u04-1 your first breakfast with your new flatmate in the
dorm kitchen; u04-2 a day without lectures; u04-3 friends come over to
the dorm kitchen. Mostly fits already.

| Change | Estonian | English |
|---|---|---|
| Ta on tubli, ta ärkab vara ja töötab. → | Me elame koos. | We live together. |
| Ma ei tööta täna. → | Ma ei lähe täna ülikooli. | I'm not going to the university today. |

Dialogue: Katrin (Estonian student) and Emily from the US; "Ma töötan täna kodus"
becomes a day without lectures, the exam line stays.

### Unit 5: Things, plurals and describing

Situations: u05-1 moving into your dorm room, things everywhere;
u05-2 a second-hand shop, buying winter clothes; u05-3 **the Halloween
party in the dorm**: costumes and colors. Free slots: 3 in u05-1, 4 in
u05-3.

| Change | Estonian | English |
|---|---|---|
| Lapsed on kodus. → | Toakaaslased on kodus. | The roommates are at home. |
| add u05-1 | Kus on minu laadija? | Where's my charger? |
| add u05-1 | Padjad ja tekid on seal. | The pillows and blankets are over there. |
| Kas see on värske? → | Need kindad on soojad. | These gloves are warm. |
| add u05-3 | Sinu kostüüm on väga lahe! | Your costume is really cool! |
| add u05-3 | Ma olen must kass. | I'm a black cat. |
| add u05-3 | Kõrvitsad on oranžid. | The pumpkins are orange. |
| add u05-3 | Nõiad, vampiirid ja kummitused! | Witches, vampires and ghosts! |

The color note gains *oranž, oranži, oranžid*. Dialogue "At the
second-hand shop": Kertu helps Marie find a Halloween costume and a
warm hat; the color, size and price lines stay in shape.

### Unit 6: Numbers, prices and food

Situations: u06-1 **the Christmas market on Town Hall Square**: prices;
u06-4 the first week of lectures: what time, which day (the dead-phone
situation goes); u06-2 the supermarket checkout, then a bar with
friends; u06-3 the university café between lectures.

| Change | Estonian | English |
|---|---|---|
| See on odav, ainult üks euro. → | Piparkook maksab ainult üks euro. | A gingerbread cookie costs only one euro. |
| See kott maksab kolmkümmend eurot. → | Hõõgvein maksab viis eurot. | Mulled wine costs five euros. |
| Kolm teed, palun. → | Kaks õlut, palun. | Two beers, please. |
| Kilo suhkrut, palun. → | Kas teil on kliendikaart? | Do you have a loyalty card? (what the cashier asks) |
| Ma ei joo kohvi. → | Kas kotti on vaja? | Do you need a bag? (cashier) |
| Ma elan koos sõbraga. → | Ma elan koos toakaaslasega. | I live with a roommate. |

Dialogue "At the Christmas market": same shape as now, with mulled
wine: "Kaks hõõgveini, palun." / "Alkoholiga või ilma?" / "Üks
alkoholiga ja üks ilma." / price / card.

### Unit 7: Wanting, being able, having to

Situations: u07-1 a new friend asks what you like doing in your free
time; u07-2 exam week: you have to study; u07-4 **party and sauna
plans**; u07-3 calling a café (as now). Free slots: 3 in u07-1, 2 in
u07-2, 5 in u07-4.

| Change | Estonian | English |
|---|---|---|
| add u07-1 | Kas sa tahad täna peole tulla? | Do you want to come to the party tonight? |
| add u07-1 | Ma tahan saunas käia. | I want to go to the sauna. |
| add u07-1 | Kas sa oskad uisutada? | Can you ice-skate? |
| Ma pean täna töötama. → | Ma pean täna kodutööd tegema. | I have to do homework today. |
| add u07-2 | Ma pean essee kirjutama. | I have to write an essay. |
| add u07-4 | Lähme välja! | Let's go out! |
| add u07-4 | Lähme sauna! | Let's go to the sauna! |
| add u07-4 | Tule tantsima! | Come dance! |
| add u07-4 | Ma ei saa, mul on homme eksam. | I can't, I have an exam tomorrow. |

Dialogue: Giulia instead of Aisha; otherwise as now.

### Unit 8: My home and my town

Situations: u08-1 visiting an Estonian friend's flat; u08-2 in town:
library, café, movies, the city center; u08-3 a visitor asks you the
way; u08-4 where you live and study.

| Change | Estonian | English |
|---|---|---|
| Ema on köögis. → | Minu toakaaslane on köögis. | My roommate is in the kitchen. |
| Lapsed on elutoas. → | Pidu on köögis! | The party's in the kitchen! |
| Lapsed lähevad kooli. → | Ma lähen raamatukokku. | I'm going to the library. |
| Bussipeatus on kooli ees. → | Bussipeatus on ülikooli ees. | The bus stop is in front of the university. |
| Auto on maja ees. → | Jalgratas on maja ees. | The bike is in front of the building. |
| add u08-4 | Ma elan ühiselamus. | I live in the student dorm. (note: students say *ühikas*) |

Dialogue: Liis shows Lena her flat; as now.

### Unit 9: Places, people and what I have

Situations: u09-1 a busy day between lectures, work and a party;
u09-2 a classmate asks about your family and your flatmates; u09-3 as
now; u09-4 as now with a student cast.

| Change | Estonian | English |
|---|---|---|
| Mul on kaks last. → | Mul on kaks venda. | I have two brothers. |
| Kas sul on pliiats? → | Kas sul on laadija? | Do you have a charger? |
| Meil on aias ilusad lilled. → | Mul on homme eksam. | I have an exam tomorrow. |
| Ta on koosolekul. → | Ta on eksamil. | He / She is taking an exam. |

Dialogue "Coffee after the lecture": Kadri and Daniel stay (Daniel's
family stays in Nigeria); two meetings become two lectures, the son
becomes a flatmate.

### Unit 10: Likes, feelings and the weather

Situations stay (they fit); the cast becomes students.

| Change | Estonian | English |
|---|---|---|
| Minu perele meeldib maal elada. → | Mulle meeldib saunas käia. | I like going to the sauna. |
| Mulle meeldib see punane pliiats. → | Mulle meeldib Tartu väga. | I really like Tartu. |
| Mul on koosolekul igav. → | Mul on loengus igav. | I'm bored in the lecture. |
| Täna on kakskümmend kraadi sooja. → | Kell neli on juba pime. | It's already dark at four. |
| Mulle meeldib suvi. → | Esimene lumi! | The first snow! |

Dialogue: Matteo from Italy instead of Mateo from Mexico ("Itaalias"
for "Mehhikos").

### Unit 11: Time, days and dates

Situations: u11-1 you and your flatmate look at the semester calendar
(the duplicate dead-phone text and the stray first line of the note
go); u11-2 when you have lectures, when it gets dark, when exams are;
u11-4 dates before the winter break; u11-3 **autumn and winter
holidays**: birthdays, mardipäev, kadripäev, the Christmas market,
Christmas Eve, New Year's Eve.

| Change | Estonian | English |
|---|---|---|
| Buss number viis läheb kesklinna. → | Oktoober, november, detsember. | October, November, December. |
| Kuidas su tervis on? → | Mis kuu praegu on? | What month is it now? |
| Mul on palavik ja kõht valutab. → | Detsember on pime kuu. | December is a dark month. |
| Mul on arstile veel üks küsimus. → | Jaanuar on eksamikuu. | January is exam month. |
| Kas sa tunned minu kolleegi? → | Praegu on november. | It's November now. |
| Täna on viies mai. → | Täna on viies november. | Today is the fifth of November. |
| Homme on esimene juuni. → | Homme on esimene detsember. | Tomorrow is the first of December. |
| Ma töötan esmaspäeval ja teisipäeval. → | Mul on esmaspäeval ja teisipäeval loengud. | I have lectures on Monday and Tuesday. |
| Suvel on siin väga ilus. → | Novembris on väga pime. | It's very dark in November. |
| Mais on juba soe. → | Jaanuaris on eksamid. | The exams are in January. |
| Ma ei oska nädalavahetusel puhata. → | Nädalavahetusel lähen ma Tallinnasse. | On the weekend I'm going to Tallinn. |
| Mitmendal mail kontsert on? → | Mitmendal jaanuaril eksam on? | What date in January is the exam? |
| Kontsert on üheksandal mail. → | Eksam on kahekümnendal jaanuaril. | The exam is on the twentieth of January. |
| Ma pean üheksandal mail arsti juures olema. → | Ma pean viiendal jaanuaril Tartus tagasi olema. | I have to be back in Tartu on the fifth of January. |
| Minu korter on teisel korrusel. → | Minu tuba on teisel korrusel. | My room is on the second floor. |
| Eesti Vabariigi aastapäev … (both items) → | Mardipäev on kümnendal novembril. | St. Martin's Day is on the tenth of November. |
| | Kadripäev on kahekümne viiendal novembril. | St. Catherine's Day is on the twenty-fifth of November. |
| Jaanipäev on kahekümne neljandal juunil. → | Jõululaupäev on kahekümne neljandal detsembril. | Christmas Eve is on the twenty-fourth of December. |
| Omari õele meeldib jaanipäeval tantsida. → | Vana-aastaõhtu on kolmekümne esimesel detsembril. ⚑ spelling | New Year's Eve is on the thirty-first of December. |
| Meie kooli sünnipäev on viiendal oktoobril. → | Jõuluturg on Raekoja platsil. | The Christmas market is on Town Hall Square. |

"Jõulud on detsembris.", "Häid jõule!", "Head uut aastat!" and the
birthday items stay. The mardipäev and kadripäev notes say what they
are (children in costumes going door to door, the Estonian answer to
Halloween), and the Christmas Eve note says it is the main day of
Christmas in Estonia. Dialogue: Siim and Giulia plan the Christmas market and a
birthday instead of a movie; "Indias on aprillis juba palav" goes.

### Unit 12: Plans and what happened

Situations: u12-1 plans for the winter break and trips; u12-2 Monday
after a weekend: what you did; u12-4 the Halloween party and the trip,
in the past; u12-3 a postcard from Tallinn.

| Change | Estonian | English |
|---|---|---|
| Kas sa tuled ka? (duplicate of u04-1) → | Laupäeval sõidame laevaga Helsingisse. | On Saturday we're taking the ferry to Helsinki. |
| Suvel lähen ma Pärnusse. → | Jõuludeks sõidan ma koju. | For Christmas I'm going home. (A chunk: *jõuludeks* is A2 grammar) |
| Järgmisel nädalal on mul puhkus. → | Järgmisel nädalal on mul kolm eksamit. | I have three exams next week. |
| Minu sõber tuleb ülehomme Nigeeriast külla. → | Minu ema tuleb detsembris Saksamaalt külla. | My mom is coming from Germany to visit in December. |
| Juulis tahan ma iga päev ujuda. → | Jaanuaris tahan ma Lapimaale sõita. | In January I want to go to Lapland. |
| Eelmisel aastal elasin ma Mehhikos. → | Eelmisel aastal elasin ma Pariisis. | Last year I lived in Paris. |
| Laupäeval läksime me randa. → | Laupäeval läksime me sauna. | On Saturday we went to the sauna. |
| Ma sain sõbralt kirja. → | Ma sain emalt paki. | I got a package from my mom. |
| Minu vend tuli eile Kanadast. → | Pidu oli väga lahe! | The party was really cool! |
| Tervitused Pärnust! → | Tervitused Tallinnast! | Greetings from Tallinn! |
| Lapsed mängisid õues. → | Me käisime vanalinnas. | We went to the old town. |
| Varsti on suvi! → | Varsti on jõulud! | Christmas is coming soon! |
| Suvel kavatsen ma Eestis reisida. → | Jaanuaris kavatsen ma Riias käia. | In January I plan to visit Riga. |

Dialogue "A weekend on Saaremaa" stays as it is, with Hana and her
parents from Japan.

## Steps

0. **55a docs** (`pr/55-a-docs`). The decisions are already in
   `docs/decisions.md` (P1 amended, P18, landed with this plan).
   `docs/content.md` and "Rules for every stage" in `C-content.md` drop
   `german` and `saksa` from the forbidden grep (`bjarne` and `hamburg`
   stay) and say "several home countries from all over the world,
   Germany among them, no notes for speakers of one language".
   `content/pipeline/curriculum.md` gets the new situation ideas for
   units 1 to 12. The content-stage skill gets a row for `55a` →
   `pr/55-a-docs` and `55 unit NN` → `pr/55-unit-NN`, and step 1 of the
   skill reads this plan for those arguments. → verify: `grep -n
   "saksa" docs/content.md docs/plans/C-content.md` shows only the new
   wording; `node content/pipeline/check-curriculum.mjs` passes.
1. **One PR per unit, in unit order** (`pr/55-unit-NN`, commit
   `feat(content): unit NN erasmus retheme`). A fresh `coder-opus`
   session gets this plan's unit section, the unit JSON and
   `src/contracts/content.ts`, nothing else. It changes situations,
   items, dialogue, shadow lines and note examples as listed, keeps
   grammar and ids. A fresh validation session (morphology, sequencing,
   back-translation, verbatim, the ⚑ facts) writes the unit's 55 section
   in `validation.md`; blocking findings go back to a fresh coder
   session. → verify: `pnpm content:check`, `pnpm content:build`
   (audio for every new item), `check.py` exits 0, `pnpm content:check
   --shape` shows no lesson above 13 live items, the grep from step 0 is
   clean, `bash scripts/ci-local.sh` passes. Output in the PR body.
2. **Fit check over the whole course** (after unit 12, fresh session).
   → verify, printed in the PR body: no lesson situation mentions work,
   a colleague, a meeting or children; a count of nationality and
   home-country mentions (items and dialogues) shows Germany at most a
   third of them and at least eight other countries, from at least
   three continents; no note addresses speakers of one language; every lesson has at least one item about
   university, dorm, shopping, going out or the season; no duplicate
   Estonian across lessons; `pnpm tsx scripts/simulate-learner.ts
   --summary` shows no profile worse than on main.

## Owns

`content/unit-*.json`, `content/ids.lock.json`, `src/generated/content.ts`,
`public/audio/**`, `content/pipeline/curriculum.md`,
`content/pipeline/validation.md` (its 55 sections), `scripts/content/morph/names.txt`
(new names only), and in 55a `docs/content.md`,
`docs/plans/C-content.md` (the rules paragraph),
`.claude/skills/content-stage/SKILL.md` (the argument table and step 1). No change
to `src/contracts/`, no new dependency.

## Escalate if

A replacement doesn't fit the unit's grammar without a chunk note, a
lesson would go above 13 live items, or validation calls a line odd but
grammatical. Log it in `blocked.md`, don't rewrite on a hunch.

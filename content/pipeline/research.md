# Research: what Estonian A1 and A2 require

Stage C1 of the content pipeline. Facts only, every line in our own words, each claim tagged with a level and at least one source id. Level tags follow the source that states the requirement: the official A2 description (S2) and the A2 exam page (S1) for A2, the A1 course plans (S5, S7, S8, S9, S11, S12) and the old units for A1, with the Keeleklikk course map (S3) as a cross-check on order and topics. See the notes at the end for how conflicts between sources were handled.

## Sources

- [S1] Harno, Estonian language proficiency exams (A2 level description, exam structure, tasks): https://www.harno.ee/eesti-keele-tasemeeksamid
- [S2] Ilves, "Algaja keelekasutaja. A2-taseme eesti keele oskus" (2008), official A2 level description, hosted by Harno: https://www.harno.ee/sites/default/files/documents/2021-06/Algaja-keelekasutaja.-A2-tase.pdf
- [S3] Keeleklikk, A1 and A2 Estonian course map (16 chapters, lesson and grammar tutorial titles): https://www.keeleklikk.ee/en/A/coursemap/list/1
- [S4] English Wikipedia, Estonian grammar (forms, cases, verbs, negation, word order): https://en.wikipedia.org/wiki/Estonian_grammar
- [S5] Keeltekeskus Kaja, A1 curriculum (topics, grammar): https://www.keeltekeskuskaja.ee/eesti-keele-oppekava-algtase-a1
- [S6] Keeltekeskus Kaja, A2 curriculum (topics, grammar): https://www.keeltekeskuskaja.ee/eesti-keele-oppekava-algtase-a2
- [S7] Tallinna Keeltekool, A1 curriculum: https://tallinnakeeltekool.ee/w/images/3/34/Eesti_keel_A1.pdf
- [S8] Keeltekool Kirjatäht, A1 curriculum: https://kirjataht.ee/wp-content/uploads/2021/05/EESTI-KEELE-OPPEKAVA-A1-tase-1.pdf
- [S9] A&E Keeltekool, A0-A1 curriculum: https://aekeeltekool.ee/programm/a0-a1-taseme-eesti-keele-oppekava/
- [S10] A&E Keeltekool, A2.1 and A2.2 curricula: https://aekeeltekool.ee/programm/a2-taseme-eesti-keele-oppekava/
- [S11] Reiting, A1 course plan: https://reiting.ee/wp-content/uploads/2024/06/Eesti_keele_koolitus_A1_tasemel_2024.pdf
- [S12] EV Arengu, A1 curriculum: https://evarengu.ee/wp-content/uploads/2024/11/Eesti-keel-A1-oppekava.pdf
- [S13] Old unit 1: old-units/unit-01.json
- [S14] Old unit 2: old-units/unit-02.json
- [S15] Old unit 3: old-units/unit-03.json
- [S16] Old unit 4: old-units/unit-04.json
- [S17] Old unit 5: old-units/unit-05.json
- [S18] Old unit 6: old-units/unit-06.json
- [S19] Old unit 7: old-units/unit-07.json
- [S20] Old unit tag list: old-units/tags.json

## Grammar

### Language basics and sound

- A1: Estonian has no articles and no grammatical gender, and the third person singular pronoun covers both he and she. [S2][S4][S13]
- A1: There is no dedicated future tense; the present tense plus a time word carries future meaning. [S2][S15]
- A2: The official description also names a periphrastic way to talk about the future with the verb hakkama, and warns that learners overuse it. [S2]
- A1: The alphabet and its letter-to-sound mapping are taught first, including the special vowels õ, ä, ö, ü. [S3][S5][S7][S8][S11][S12][S20]
- A1: Stress falls on the first syllable of a word. [S13]
- A1: Learners meet the three sound lengths (short, long, overlong) and the contrast between the letters p/t/k and b/d/g. [S20][S8][S13]
- A2: Perceiving the length contrast reliably is considered beyond A2; learners should be familiar with it because spelling depends on it, but accent and length errors are tolerated at this level. [S2]
- A2: Spelling knowledge covers capital letters for names, basic punctuation, common abbreviations, and symbols such as the at sign and the euro sign. [S2]

### Pronouns and questions

- A1: The six personal pronouns (I, you singular, he/she, we, you plural or polite, they), each with a short and a long form, with the short form normal in speech. [S3][S13][S4]
- A1: The plural you also serves as the polite form of address to one person, and the choice between informal and formal address is taught early. [S3][S13][S2]
- A1: The question particle kas turns a statement into a yes/no question. [S2][S3][S14]
- A1: Core question words: who, what, where, where to, where from, how, how many, how much, when. [S3][S9][S2][S13][S17]
- A1: Object forms of the personal pronouns (mind, sind, teda) and the allative forms (mulle, sulle, talle) are used from early on. [S18][S4]
- A2: Learners use both the long and the short variants of pronoun cases, for example mulle and minule, though not always as a native speaker would vary them. [S2]
- A2: Demonstratives (this, that, that one over there), interrogatives beyond the basic set (milline, missugune), and quantifying pronouns such as kõik, mõni, keegi are used receptively and to a limited degree productively. [S4][S2]
- A2: Reflexive pronoun ise and its forms are recognised. [S4][S2]

### Verbs: present, negation, moods

- A1: The verb olema in the present tense in all persons, including the identical third person form for singular and plural. [S3][S13][S9][S11]
- A1: The present tense of regular verbs uses one set of personal endings on the stem, so knowing the first person form gives the rest. [S15][S3][S5][S7]
- A1: Common irregular or stem-changing verbs such as minema, tegema, tulema, and verbs with consonant change in the stem are taught as whole forms. [S15][S3][S2]
- A1: Negation of the present is the particle ei plus the bare verb stem, the same for every person; pole is the spoken short form of the negated olema. [S13][S14][S4][S11]
- A1: The imperative in the informal singular and the plural or polite form, with the polite plural ending in -ge or -ke. [S11][S16][S3][S2]
- A2: The negative imperative uses the auxiliary ära (ärge for plural or polite) plus an imperative form. [S2][S4]
- A1: The two infinitives, the ma-infinitive (dictionary form) and the da-infinitive, and which verbs take which. [S5][S7][S9][S15][S19][S3]
- A2: The ma-infinitive inflected as -mas, -mast, -mata (for being in the middle of an action, coming from an action, without doing it), and the -des form of the da-infinitive. [S2][S4][S3]
- A1: Modal and semi-modal verbs with an infinitive: pidama (must), oskama (know how to), tahtma (want), võima and saama (can). [S14][S15][S19][S2][S3]
- A1: The simple past tense of common verbs appears in A1 course plans as a regular target. [S5][S7][S8][S9][S3]
- A2: The official A2 description expects the simple past for narrating past events and states that forming it is still error-prone, especially with stem changes. [S2][S10]
- A2: The perfect tense (olema plus the -nud participle) is used for summarising past events and for experience, and the pluperfect is part of the described inventory. [S2][S3]
- A2: The official description expects affirmative and negative indicative forms in present, simple past, perfect and pluperfect, and the negative past built from ei plus the -nud participle. [S2][S4]
- A2: The present conditional is used for polite requests and for if-clauses, with the personal-ending-free -ks form preferred by learners for simplicity. [S2][S6][S10]
- A1: Fixed polite conditional forms of a few verbs (tahaksin, sooviksin, saaksin) are learned for ordering and requests. [S19][S5][S7][S8]
- A2: Impersonal (passive-like) forms in the present and simple past, and general-person constructions that express necessity without a named subject, built with tulema or pidama and the da-infinitive. [S2][S3]
- A2: The participles -nud, -tud, -v, -tav are recognised in common verbs and used as adjectives and in past-tense forms. [S2][S3]
- A2: The commonest verb government patterns are known, including verbs that always take a partitive object, verbs that take a place case, and phrases like the role or profession with a translative or essive. [S2][S3]
- A2: Particle verbs and verb-plus-word idioms are learned as groups by shared particle or shared main word, with word order of the parts a known difficulty. [S2]
- A2: Causative and non-causative verb pairs are recognised. [S2]

### Nouns and adjectives

- A1: Singular nominative, genitive and partitive are the three basic case forms, taught with each new word rather than by rule. [S9][S11][S14][S15][S8]
- A1: The plural in -d for the nominative and how it shows up in shopping and price contexts. [S14][S3][S9]
- A1: The partitive singular appears after numbers above one, after measure words, with negated objects, and as the object of verbs such as otsima, tahtma and jooma. [S14][S15][S2][S11][S3]
- A1: The genitive expresses possession and comes before the possessed noun, with pronoun genitives (minu, sinu, tema, meie, teie, nende) and the short spoken forms mu and su. [S18][S2][S3]
- A1: The three inner place cases (illative, inessive, elative) answer where to, where, where from. [S16][S11][S9][S3][S2]
- A1: The three outer place cases (allative, adessive, ablative) answer the same three questions for surfaces, open places, events, and for time of day. [S16][S15][S11][S3][S2]
- A1: Some common nouns have a short illative form instead of the -sse ending (for example words for home, shop, cinema). [S16][S2]
- A1: The comitative -ga expresses with or by means of, including means of transport; the abessive -ta expresses without. [S14][S16][S3]
- A2: The case a place name takes (inner or outer) is learned name by name, with a tendency for names ending in -maa, -mägi and -järv to take the outer cases. [S2]
- A2: The full set of fourteen cases in singular and plural: nominative, genitive, partitive, illative, inessive, elative, allative, adessive, ablative, translative, terminative, essive, abessive, comitative. [S2][S4]
- A2: The translative (change of state or deadline, ends in -ks), terminative (up to, ends in -ni) and essive (as, ends in -na) are added on top of the A1 case set. [S2][S4][S3]
- A2: Learners tend to fail on choosing the stem vowel of the genitive and on words whose stem changes, so the genitive stem is the base for forming most other cases. [S2][S3]
- A2: The partitive plural and the plural of the other cases are taught, including the difference between the endings of the plural stem. [S2][S4][S19]
- A2: Consonant gradation (strong and weak grade alternating between forms) and other stem alternations are recognised as regular patterns. [S2][S3][S4]
- A2: Nouns that occur only in the singular (substances, abstract collectives, illnesses) and only in the plural (paired objects, some holidays) are known. [S2]
- A2: Adjectives before the noun agree with it in case and number, except that before the terminative, essive, abessive and comitative the adjective stays in the genitive and agrees in number only. [S2][S4]
- A1: Colour words and basic descriptive adjectives are used in front of nouns, in nominative singular and plural. [S11][S10][S3][S18]
- A2: Adjective comparison: the comparative with -m, the analytic superlative with kõige plus the comparative, and the most frequent synthetic superlatives such as parim. [S2][S3][S4][S6]
- A2: Adverbs are formed from adjectives with -lt and -sti, and adverbs have comparison forms with a few irregular ones. [S2]
- A2: Diminutives with -ke exist and are recognised, with overuse a typical learner error. [S2]

### Numbers, time, quantity

- A1: Cardinal numbers 1 to 10, then 11 to 19 with -teist, tens with -kümmend, hundred and thousand, and how to read phone numbers and prices. [S17][S3][S9][S5]
- A1: Ordinal numbers appear for dates, floors and sequence. [S8][S3][S2]
- A1: Clock time, including half past and quarter to and past expressions, with the following hour counted, and days of the week, months and seasons. [S17][S3][S7][S9]
- A1: Time expressions with cases: outer case for parts of the day and days, inner case for months and seasons, and plain forms for clock times. [S17][S15][S2]
- A2: The official description expects time to be expressed with the right case for when, how long, and until when, including the terminative for an endpoint and the translative for a deadline. [S2][S3]
- A2: Learners can state dates and years and the day of a month, and often err in declining ordinal numbers in the when-question. [S2]
- A2: Numbers 1 to 10 and their ordinals are declined in all cases, while larger numbers are used mainly in the nominative, genitive, allative and translative. [S2]
- A2: The noun after a number above one, after palju, vähe, natuke and measure words takes the partitive, singular for uncountable and plural for countable things. [S2][S17][S19]
- A2: Fractions and portions (pool, veerand, paar) and measure nouns (litre, kilo, glass, bottle) are used with the partitive. [S2][S3]
- A2: Frequency and repetition are expressed with adverbs (harva, vahel, tihti) and with iga plus a time noun, and with the -ti ending for days. [S2]

### Sentence structure

- A1: The verb takes the second position in the clause while the subject can be moved, so the order is flexible but not free. [S15][S2][S4]
- A1: Possession and having are expressed with the adessive of the possessor plus olema (mul on), negated as mul pole plus a partitive. [S15][S18][S2][S3]
- A1: Liking is expressed with the allative of the experiencer plus meeldima, and the liked thing is the subject and agrees in number. [S15][S19][S3]
- A1: Feelings and states are expressed on the same pattern as possession, with the experiencer in an outer case. [S15][S2]
- A2: Four basic sentence types: normal (subject, verb, object), existential (place or time first, then being), possessor-experiencer, and resultative (becoming); A2 texts use the first three mainly. [S2]
- A2: Total and partial object: the partial object (partitive) for ongoing, unbounded or negated actions and unknown amounts, and the total object (genitive or nominative) for completed actions on a whole object. [S2][S4]
- A2: Yes/no questions with kas and information questions, negative questions and answering them are a known difficulty. [S2]
- A2: Coordinating conjunctions ja, ning, aga, kuid link clauses, and simple subordinate clauses with et and sest. [S2][S1]
- A2: Exclamatory and wish sentences appear with the particle küll and with the conditional. [S2]
- A2: Word order follows information structure: the topic comes first and the most important new information comes last. [S2]

### Postpositions and adverbs

- A1: Common place words: ees, taga, all, peal, kõrval, juures, vahel, and directional adverbs (paremal, vasakul, otse, siin, seal). [S2][S3][S6][S16][S8][S7]
- A2: Postpositions govern the genitive and often come in a set of three (to, at, from), for example juurde, juures, juurest, and they are placed after the noun. [S2][S4][S3]
- A2: Adverbs of time, manner and degree: praegu, kohe, vara, hilja, väga, üsna, natuke. [S2]
- A2: Learners often place a postposition before its noun in spontaneous speech; the description flags this. [S2]

### Word formation

- A2: Word derivation at recognition level: -lane for nationalities, -ja for agents, -mine for actions, -us and -dus for qualities, -ne, -lik, -line, -tu, -kas for adjectives. [S2]
- A2: Compound words are learned as wholes, with their parts recognised. [S2]

## Vocabulary areas

- A1: Greetings, farewells, politeness words, thanks, apologies and setting out a request. [S3][S5][S7][S8][S9][S13]
- A1: Personal data: name, spelling, address, phone number, email, nationality, languages, country of origin, age, date of birth. [S3][S5][S7][S8][S12][S13]
- A1: Family members, friends and acquaintances, and words describing people, appearance and character. [S3][S5][S7][S8][S11][S18]
- A1: Numbers, money, prices, and units of amount in shopping. [S3][S5][S9][S17]
- A1: Time words: clock, days of the week, months, seasons, parts of the day, and frequency words. [S3][S5][S7][S9][S11][S17]
- A1: Food and drink, meals, café and restaurant vocabulary, and menu words. [S3][S5][S9][S11][S12][S14][S19]
- A1: Clothing, colours and shopping vocabulary. [S3][S8][S11][S10]
- A1: Home and living space, rooms, furniture, and household items. [S3][S7][S8][S10]
- A1: Daily routine verbs and everyday activities. [S3][S5][S7][S15]
- A1: Study, work, occupations and workplaces. [S3][S5][S7][S8][S11][S12]
- A1: Free time, hobbies, sport, music, reading, cinema and theatre. [S3][S5][S7][S8][S12][S15]
- A1: Transport, travel, tickets, directions, places in a town, and points of the compass. [S3][S5][S7][S8][S9][S11][S16]
- A1: Weather, seasons, nature, and basic animal and plant words. [S3][S5][S7][S8]
- A1: Body parts, health complaints, a visit to the doctor and pharmacy words. [S3][S8][S11][S12]
- A1: Holidays and traditions in Estonia and elsewhere. [S3][S5][S7][S8][S9]
- A2: The exam draws on a fixed set of broad themes: personal data, house and home, surroundings, daily life, free time and entertainment, travel, relations with other people, health and body care, education, shopping, food and drink, services, places, language, weather. [S1]
- A2: Themes for speaking and writing tasks cover talking about oneself and others, education, occupation, services, home and neighbourhood, health, hobbies, shopping and prices, food and drink, relations with people, environment and weather, culture and language learning, travel and sights. [S2][S6]
- A2: General-concept words are grouped by meaning categories: things, actions, qualities and states, quantity, space and time, relations. [S2]
- A2: Core verb vocabulary: the most frequent verbs such as olema, tulema, minema, tegema, panema, saama, jääma, viima, tooma, pidama, hakkama, and transitive verbs like võtma, andma, kirjutama. [S2][S10]
- A2: Vocabulary for describing people and objects: size, shape, colour, material, age, marital status, cleanliness, sense perception, emotions. [S2][S3][S6]
- A2: Vocabulary of the state of the body, feeling unwell, and body-related complaints. [S2][S3][S6][S10]
- A2: Housing vocabulary for describing, renting and furnishing a flat, including rooms, furniture and household appliances. [S2][S3][S10]
- A2: Vocabulary for jobs, job search, CV and the working day. [S2][S3][S6][S10]
- A2: Vocabulary for public services: post office, bank, hairdresser, police and rescue services, migration authority. [S2][S6][S10]
- A2: Vocabulary for culture and events: concerts, exhibitions, festivals, sports, tickets, and invitations. [S2][S3][S6][S10]
- A2: Weather, animals, birds, plants and map vocabulary. [S2][S6]
- A2: Time and relation adverbs and adjectives: eile, täna, homme, varsti, enne, pärast, eelmine, järgmine, viimane. [S2]
- A2: Formulaic phrases for greetings, introductions, congratulations, toasts, farewells and letter openings and endings. [S2][S3]
- A2: Some Estonian cultural concepts are recognised: national dishes, main holidays, well-known places and people, administrative terms such as farm and village. [S2][S3]
- A2: Learners tend to use international words where an Estonian word exists, so common Estonian equivalents are worth teaching next to the international word. [S2]

## Situations

### A1

- A1: Meet and greet people, introduce yourself and others, say goodbye. [S3][S5][S7][S8][S9][S12]
- A1: Fill in a simple form with personal details and give a phone number or address. [S5][S7][S8][S12]
- A1: Cope when you do not understand: ask someone to repeat, speak slowly, or spell a word. [S3][S9][S13]
- A1: Order food and drink in a café or restaurant and understand a simple menu. [S3][S5][S8][S9][S12][S14][S19]
- A1: Buy things in a shop, ask for a price, and pay. [S3][S5][S7][S8][S9][S14][S17]
- A1: Ask for and give the time, the day and the date. [S3][S5][S7][S9][S17]
- A1: Talk about your family and describe a person. [S3][S5][S7][S8][S11][S18]
- A1: Talk about your daily routine, work or study. [S3][S5][S7][S8][S15]
- A1: Say what you like and what you must do. [S3][S11][S15]
- A1: Take public transport, ask for a ticket, ask for directions and follow them. [S3][S5][S7][S8][S11][S16]
- A1: Make a simple phone call. [S5][S7][S9]
- A1: Describe the weather and understand a short forecast. [S3][S5][S7][S8]
- A1: Write a short postcard or a short simple message. [S5][S7][S8][S12]
- A1: Talk about hobbies and free time and invite someone to something. [S3][S5][S7][S8][S9][S12]
- A1: Say something is wrong with your health and buy simple medicine. [S3][S8][S11][S12]

### A2

- A2: The A2 exam has four parts of equal weight (writing, listening, reading, speaking), and a pass needs at least sixty per cent overall with no part at zero. [S1]
- A2: The exam writing part asks the candidate to write out the data from a business card (at least 25 words), and to write either a short message, note or invitation (at least 30 words) or a short creative text. [S1]
- A2: The exam listening part uses choice tasks with pictures, numbers or words, true-false tasks, short-answer tasks and matching tasks, based on short conversations, announcements and instructions. [S1]
- A2: The exam reading part uses multiple choice with three options, matching a text to a sentence, matching notices to explanations or places to descriptions, and gap tasks with three options. [S1]
- A2: The exam speaking part has the candidate describe a picture and answer questions about it, and ask and answer questions using an idea map. [S1]
- A2: The four communication areas are personal life, public life, work and education, and A2 users cope best in the personal area and in simple public service situations. [S2][S1]
- A2: Deal with public offices: introduce yourself, state the reason for coming, answer simple factual questions, understand simple instructions and signs, and fill in a form. [S2]
- A2: Use everyday services: post, bank, insurance, hairdresser, shops, and communications services, stating wishes, asking about opening hours and prices, and choosing how to pay. [S2][S6][S10]
- A2: Handle a health situation: give patient data, register for a doctor's appointment, ask about opening hours and prices, call an ambulance, and buy medicine at a pharmacy. [S2][S6][S3][S10]
- A2: Search for and rent a home: state wishes in general terms, give personal data for documents, understand advertisements, and report a problem to the owner. [S2][S3][S10]
- A2: Reserve a table, understand a menu and food labels, order food and drink, and say how you want to pay. [S2][S3][S6][S10]
- A2: Travel: get facts about transport and accommodation, buy tickets, understand repeated announcements and simple instructions, book a trip or a room, and ask for and give directions using a map. [S2][S3][S6][S10]
- A2: Study-related tasks: ask about courses, understand timetables and teacher instructions, and as a parent understand school notices. [S2][S3]
- A2: Leisure tasks: ask for facts about events, understand programmes and simple rules, invite guests and respond to invitations, thank people, and take leave. [S2][S3][S6][S10]
- A2: Work-related tasks: understand job advertisements, ask simple questions about a job, fill in a short CV form, answer simple interview questions, understand routine tasks and simple safety rules. [S2][S3][S6][S10]
- A2: Talk about yourself and others: personal data, a short introduction, presenting other people, describing appearance and character, family, home, work, education and hobbies. [S2][S6][S10]
- A2: Talk about past events with the simple past and the perfect, such as a holiday, a day, or a celebration. [S2][S6][S10][S3]
- A2: Describe an ordinary day and routines, and ask others the same. [S2][S6][S3]
- A2: Describe your home area, ask where you are, give and follow directions, understand a weather report and describe the weather at a moment in time. [S2][S3][S6]
- A2: Talk about shopping: quantities, sizes, prices, quality in general terms, offers and discounts, and payment. [S2][S3][S6]
- A2: Talk about food habits, recipes and hospitality at the table. [S2][S6][S3]
- A2: Social functions: greeting, addressing people with names or titles, introducing, congratulating, toasting, thanking, apologising, and saying farewell, with time-appropriate greetings. [S2][S3]
- A2: Attitude functions: agree and disagree, state ability and obligation, express preference, like and dislike, joy, displeasure, hope, disappointment, surprise, interest, and give comfort. [S2]
- A2: Persuasion functions: allowed and forbidden, suggestions, requests, wishes, warnings, offering and asking for help, and invitations and answers to them. [S2]
- A2: Fact functions: identify and describe things, correct a fact, tell a short story, ask and answer questions. [S2]
- A2: Write short messages, notes and invitations, postcards, simple personal letters, and fill in forms, joining sentences with simple conjunctions. [S2][S1][S6][S10]
- A2: Leave and pass on short messages and notices by phone or writing. [S2][S6]
- A2: A2 users can follow a simple exchange of information on a familiar topic when the partner speaks slowly and clearly, but cannot keep a conversation going. [S2][S1]

## Notes

- Level tags: the six Estonian A1 course plans found (S5, S7, S8, S9, S11, S12) place more grammar in A1 than the official A2 description does, for example the simple past, the imperative and the conditional. Where a form is named in both, both sources are cited and the level shown is the earlier one. Where only the A2 description lists a feature, it is tagged A2. Stage C2 decides the actual order.
- The official A2 description estimates the active A2 vocabulary at roughly two thousand words, with a receptive vocabulary somewhat larger. It adds that the level's vocabulary is the everyday core of the language and hard to pin down with a list. [S2]
- Keeleklikk (S3) covers A1 and A2 as one course of sixteen chapters and does not label a level boundary on its map; it is used here for topic, grammar and order evidence only.
- The A2 description says forms should be learned together with their function in sentences, not only as tables. [S2]
- The A2 description says that at A2 a learner recognises most forms of the verb paradigm but still makes frequent stem and exception errors. [S2]
- Old units 1 to 7 (S13 to S20) were used only as a record of which topics and grammar they touch. Their sentences were not reused.
- No EKI word list was downloaded or quoted for this file, and no coverage numbers appear.
- Unreachable: eki.ee level description page (returned 404 on 2026-09-30). Council of Europe CEFR scale page (returned 403). Publisher tables of contents for the textbooks Tere!, Tere jälle! and E nagu Eesti could not be found through search, so textbooks appear only through the course plans that name them (S5, S7, S9, S10).

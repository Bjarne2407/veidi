# Sequence: grammar order for A1 and A2

Stage C2 of the content pipeline. Input is `research.md` only. The machine-readable order is the YAML block at the very end; `node content/pipeline/check-sequence.mjs` reads it and checks that every point lists its prerequisites, that all of them come earlier, and that no A1 point leans on an A2 point. The ids (`g-...` for grammar, `t-...` for topics) are meant to be reused as tags by the curriculum stage.

## How the order was built

Levels follow research.md: the point is A1 when the A1 course plans or the old units place it there, A2 when only the official A2 description does. All A1 points come before all A2 points, so the first twelve units can be cut from the A1 part without looking further.

Four ideas decide the order inside a level.

- Say something before analysing it. A learner needs "I am", "who are you" and a name in the first sitting, so pronouns, olema and the kas question come before any case talk.
- Word forms first, rules later. Nominative, genitive and partitive arrive as forms attached to words (research: taught with each new word). The partitive rule only comes after numbers and negation, because that is where it starts to be needed.
- One idea per step. The inner place cases come before the outer ones, and the outer ones before the "have" pattern, because "have" is just an outer case plus olema.
- A2 mostly widens A1. The A2 part first repairs the stem (participles, genitive stem, gradation), then adds the cases and tenses that need it, then sentence-level topics that use everything.

## A1 in order

1. Sound and reading: `g-sounds-alphabet`, `g-sound-length`. Stress on the first syllable rides along with the alphabet. Length and p/t/k versus b/d/g are introduced for listening and spelling only.
2. Being and asking: `g-no-articles-gender`, `g-pronouns`, `g-formal-informal-address`, `g-olema-present`, `g-questions`. This covers greetings, names, origin and family in unit one to three.
3. Sentences and everyday verbs: `g-word-order-v2`, `g-verb-present-regular`, `g-negation`, `g-irregular-verb-forms`, `g-imperative`.
4. Nouns start: `g-noun-forms-basic`, `g-plural-nominative`, `g-numbers-cardinal`, `g-partitive-uses`, `g-genitive-possession`. Shopping and food carry these.
5. Infinitives and wanting: `g-infinitives`, `g-modal-verbs`. Placed after negation because "cannot" and "do not want" are needed at once. Likes and duties come from here and from `g-liking`.
6. Where things are: `g-inner-place-cases`, `g-outer-place-cases`, `g-short-illative`, `g-comitative-abessive`, `g-place-words`. Town, transport and directions.
7. People and possessions: `g-pronoun-object-allative`, `g-having-adessive`, `g-liking`, `g-feelings-states`, `g-adjectives-basic`.
8. Time: `g-ordinals-dates`, `g-clock-days-months`, `g-time-expressions-cases`, `g-future-with-present`. The case choice for time (outer for days and parts of the day, inner for months) comes after both place-case sets.
9. Past and polite requests: `g-simple-past`, `g-polite-conditional-fixed`. The past is A1 in the course plans, though the official description calls it error-prone; it is placed last in A1 and limited to common verbs.

## A2 in order

1. Repairs and small additions: `g-spelling-conventions`, `g-negative-imperative`, `g-hakkama-future`.
2. Verb forms: `g-participles`, `g-negative-past`, `g-perfect-pluperfect`, `g-conditional`, `g-impersonal-forms`, `g-ma-infinitive-inflected`.
3. Case system: `g-genitive-stem-gradation`, `g-plural-all-cases`, `g-translative-terminative-essive`, `g-full-case-system`, `g-place-name-cases`, `g-number-only-nouns`.
4. Adjectives and adverbs: `g-adjective-agreement`, `g-comparison`, `g-adverbs-from-adjectives`.
5. Numbers and time widened: `g-numbers-declined`, `g-time-cases-extended`, `g-dates-years`, `g-quantity-measures`, `g-frequency-adverbs`, `g-adverbs-time-manner`.
6. Words that connect: `g-postpositions`, `g-pronoun-variants`, `g-demonstratives-quantifiers`, `g-reflexive-ise`.
7. Sentences: `g-sentence-types`, `g-total-partial-object`, `g-questions-extended`, `g-conjunctions`, `g-exclamations-kull`, `g-information-structure`.
8. Vocabulary-shaped grammar: `g-verb-government`, `g-particle-verbs`, `g-causative-pairs`, `g-derivation`, `g-compounds`.

## What was merged or split

- The research bullets on the three sound lengths (A1) and on perceiving length being beyond A2 are one point, `g-sound-length`, taught at A1 for recognition. The A2 remark only says errors are tolerated.
- Pronoun object forms and allative forms (research lists them together) are one point, `g-pronoun-object-allative`. The long and short variant remark at A2 is separate: `g-pronoun-variants`.
- The A2 demonstratives, interrogatives and quantifying pronouns are one point, `g-demonstratives-quantifiers`; the reflexive is split off as `g-reflexive-ise`.
- Research mentions the future twice: no dedicated tense (A1, `g-future-with-present`) and the hakkama construction (A2, `g-hakkama-future`).
- Present tense of regular verbs and the whole-form irregular verbs are separate points, since the irregular ones are learned form by form.
- The past tense forms (A1 common verbs) are `g-simple-past`. The A2 stem problems and the -nud/-tud participles are `g-participles`; the negative past and the perfect and pluperfect are built on that.
- Perfect and pluperfect are one point. Present conditional is `g-conditional`, and the three fixed polite forms at A1 are their own point, `g-polite-conditional-fixed`, that `g-conditional` builds on.
- The A2 case list, the translative, terminative and essive, and the plural of all cases are three points (`g-plural-all-cases`, `g-translative-terminative-essive`, `g-full-case-system`). The last one closes the set and includes the abessive and comitative already met at A1.
- Consonant gradation and the genitive stem are one point, `g-genitive-stem-gradation`, since research names the genitive stem as the base for the other cases.
- The two A2 number bullets (partitive after quantities, fractions and measure nouns) are one point, `g-quantity-measures`; the A1 partitive uses stay in `g-partitive-uses`.
- Word order of the parts of particle verbs, and government, are kept apart: `g-verb-government` and `g-particle-verbs`.
- Nothing from the Grammar section was dropped. Capital letters and punctuation sit in `g-spelling-conventions`; diminutives are covered in `g-derivation` with the other suffixes; the A2 postposition-placement error note is part of `g-postpositions`. The A2 clause-type bullet on wish sentences is in `g-exclamations-kull`.

## Topics and the grammar they carry

The twenty-eight `t-` ids are declared at the top of the YAML block. Each grammar point lists the topics that give it natural situations. In short:

- Meeting people (`t-greetings`, `t-personal-data`, `t-not-understanding`, `t-family-people`): sounds, pronouns, address, olema, questions, having, genitive.
- Shopping and food (`t-shopping`, `t-numbers-prices`, `t-food-drink`, `t-clothes-colours`): plural, numbers, partitive, adjectives, polite conditional, later quantity words and comparison.
- Daily life (`t-daily-routine`, `t-work-study`, `t-free-time`, `t-home`): regular and irregular verbs, negation, infinitives and modals, place cases, liking, frequency.
- Getting around (`t-transport-directions`, `t-travel-booking`): imperative, inner and outer cases, place words, postpositions, place names.
- Time, weather, health, celebrations (`t-time-calendar`, `t-weather`, `t-health`, `t-holidays`): clock and dates, time cases, future, states, then past events.
- Phone and writing (`t-phone-messages`, `t-writing`): polite requests at A1, then conjunctions, spelling and information structure.
- A2 public life (`t-public-services`, `t-housing-renting`, `t-job-search`, `t-culture-events`, `t-social-functions`, `t-persuasion-requests`, `t-opinions-wishes`, `t-past-events`): conditional, impersonal forms, full case system, government, and the perfect for telling what happened.

Topics are not levels, so an A1 topic such as food comes back at A2 with new grammar.

## Order check

```yaml
topics:
  - t-greetings
  - t-not-understanding
  - t-family-people
  - t-personal-data
  - t-shopping
  - t-daily-routine
  - t-food-drink
  - t-clothes-colours
  - t-work-study
  - t-transport-directions
  - t-home
  - t-free-time
  - t-health
  - t-numbers-prices
  - t-holidays
  - t-weather
  - t-time-calendar
  - t-writing
  - t-phone-messages
  - t-social-functions
  - t-persuasion-requests
  - t-past-events
  - t-travel-booking
  - t-opinions-wishes
  - t-public-services
  - t-culture-events
  - t-housing-renting
  - t-job-search
points:
  - id: g-sounds-alphabet
    level: A1
    prereqs: []
    topics: [t-greetings, t-not-understanding]
  - id: g-sound-length
    level: A1
    prereqs: [g-sounds-alphabet]
    topics: [t-not-understanding]
  - id: g-no-articles-gender
    level: A1
    prereqs: []
    topics: [t-greetings, t-family-people]
  - id: g-pronouns
    level: A1
    prereqs: [g-no-articles-gender]
    topics: [t-greetings, t-personal-data]
  - id: g-formal-informal-address
    level: A1
    prereqs: [g-pronouns]
    topics: [t-greetings]
  - id: g-olema-present
    level: A1
    prereqs: [g-pronouns]
    topics: [t-personal-data, t-family-people]
  - id: g-questions
    level: A1
    prereqs: [g-olema-present]
    topics: [t-personal-data, t-not-understanding, t-shopping]
  - id: g-word-order-v2
    level: A1
    prereqs: [g-olema-present]
    topics: [t-daily-routine, t-personal-data]
  - id: g-noun-forms-basic
    level: A1
    prereqs: [g-olema-present]
    topics: [t-food-drink, t-shopping]
  - id: g-plural-nominative
    level: A1
    prereqs: [g-noun-forms-basic]
    topics: [t-shopping, t-food-drink, t-clothes-colours]
  - id: g-verb-present-regular
    level: A1
    prereqs: [g-pronouns, g-word-order-v2]
    topics: [t-daily-routine, t-work-study]
  - id: g-negation
    level: A1
    prereqs: [g-olema-present, g-verb-present-regular]
    topics: [t-daily-routine, t-food-drink]
  - id: g-irregular-verb-forms
    level: A1
    prereqs: [g-verb-present-regular]
    topics: [t-daily-routine, t-transport-directions]
  - id: g-imperative
    level: A1
    prereqs: [g-verb-present-regular, g-formal-informal-address]
    topics: [t-transport-directions, t-home]
  - id: g-infinitives
    level: A1
    prereqs: [g-verb-present-regular]
    topics: [t-free-time, t-work-study]
  - id: g-modal-verbs
    level: A1
    prereqs: [g-infinitives, g-negation]
    topics: [t-free-time, t-work-study, t-health]
  - id: g-numbers-cardinal
    level: A1
    prereqs: [g-noun-forms-basic]
    topics: [t-numbers-prices, t-personal-data, t-shopping]
  - id: g-partitive-uses
    level: A1
    prereqs: [g-noun-forms-basic, g-numbers-cardinal, g-negation]
    topics: [t-food-drink, t-shopping, t-numbers-prices]
  - id: g-genitive-possession
    level: A1
    prereqs: [g-noun-forms-basic, g-pronouns]
    topics: [t-family-people, t-home]
  - id: g-inner-place-cases
    level: A1
    prereqs: [g-noun-forms-basic, g-questions]
    topics: [t-transport-directions, t-home, t-work-study]
  - id: g-outer-place-cases
    level: A1
    prereqs: [g-inner-place-cases]
    topics: [t-free-time, t-work-study, t-transport-directions]
  - id: g-short-illative
    level: A1
    prereqs: [g-inner-place-cases]
    topics: [t-home, t-free-time]
  - id: g-comitative-abessive
    level: A1
    prereqs: [g-noun-forms-basic]
    topics: [t-transport-directions, t-family-people, t-food-drink]
  - id: g-pronoun-object-allative
    level: A1
    prereqs: [g-pronouns, g-outer-place-cases, g-partitive-uses]
    topics: [t-family-people, t-holidays]
  - id: g-having-adessive
    level: A1
    prereqs: [g-outer-place-cases, g-negation, g-partitive-uses]
    topics: [t-family-people, t-home, t-personal-data]
  - id: g-liking
    level: A1
    prereqs: [g-pronoun-object-allative, g-plural-nominative]
    topics: [t-free-time, t-food-drink]
  - id: g-feelings-states
    level: A1
    prereqs: [g-having-adessive]
    topics: [t-health, t-weather]
  - id: g-place-words
    level: A1
    prereqs: [g-genitive-possession, g-inner-place-cases]
    topics: [t-transport-directions, t-home]
  - id: g-adjectives-basic
    level: A1
    prereqs: [g-plural-nominative]
    topics: [t-clothes-colours, t-family-people]
  - id: g-ordinals-dates
    level: A1
    prereqs: [g-numbers-cardinal]
    topics: [t-time-calendar, t-holidays]
  - id: g-clock-days-months
    level: A1
    prereqs: [g-numbers-cardinal]
    topics: [t-time-calendar, t-daily-routine]
  - id: g-time-expressions-cases
    level: A1
    prereqs: [g-clock-days-months, g-inner-place-cases, g-outer-place-cases]
    topics: [t-time-calendar, t-weather, t-daily-routine]
  - id: g-future-with-present
    level: A1
    prereqs: [g-verb-present-regular, g-time-expressions-cases]
    topics: [t-holidays, t-free-time]
  - id: g-simple-past
    level: A1
    prereqs: [g-irregular-verb-forms, g-time-expressions-cases]
    topics: [t-holidays, t-free-time, t-writing]
  - id: g-polite-conditional-fixed
    level: A1
    prereqs: [g-modal-verbs]
    topics: [t-food-drink, t-shopping, t-phone-messages]
  - id: g-spelling-conventions
    level: A2
    prereqs: [g-sounds-alphabet]
    topics: [t-writing, t-personal-data]
  - id: g-negative-imperative
    level: A2
    prereqs: [g-imperative, g-negation]
    topics: [t-social-functions, t-persuasion-requests]
  - id: g-hakkama-future
    level: A2
    prereqs: [g-future-with-present, g-infinitives]
    topics: [t-daily-routine, t-past-events]
  - id: g-participles
    level: A2
    prereqs: [g-simple-past]
    topics: [t-past-events, t-personal-data]
  - id: g-negative-past
    level: A2
    prereqs: [g-simple-past, g-negation, g-participles]
    topics: [t-past-events, t-daily-routine]
  - id: g-perfect-pluperfect
    level: A2
    prereqs: [g-olema-present, g-participles, g-simple-past]
    topics: [t-past-events, t-travel-booking]
  - id: g-conditional
    level: A2
    prereqs: [g-polite-conditional-fixed]
    topics: [t-persuasion-requests, t-opinions-wishes, t-public-services]
  - id: g-impersonal-forms
    level: A2
    prereqs: [g-simple-past, g-modal-verbs]
    topics: [t-public-services, t-culture-events]
  - id: g-ma-infinitive-inflected
    level: A2
    prereqs: [g-infinitives, g-inner-place-cases]
    topics: [t-daily-routine, t-free-time]
  - id: g-genitive-stem-gradation
    level: A2
    prereqs: [g-noun-forms-basic, g-plural-nominative]
    topics: [t-housing-renting, t-shopping]
  - id: g-plural-all-cases
    level: A2
    prereqs: [g-genitive-stem-gradation, g-inner-place-cases, g-outer-place-cases]
    topics: [t-housing-renting, t-food-drink]
  - id: g-translative-terminative-essive
    level: A2
    prereqs: [g-inner-place-cases, g-outer-place-cases, g-genitive-stem-gradation]
    topics: [t-job-search, t-travel-booking]
  - id: g-full-case-system
    level: A2
    prereqs: [g-plural-all-cases, g-translative-terminative-essive, g-comitative-abessive]
    topics: [t-public-services, t-housing-renting]
  - id: g-place-name-cases
    level: A2
    prereqs: [g-inner-place-cases, g-outer-place-cases]
    topics: [t-travel-booking, t-transport-directions]
  - id: g-number-only-nouns
    level: A2
    prereqs: [g-plural-nominative]
    topics: [t-food-drink, t-health]
  - id: g-adjective-agreement
    level: A2
    prereqs: [g-adjectives-basic, g-full-case-system]
    topics: [t-housing-renting, t-family-people]
  - id: g-comparison
    level: A2
    prereqs: [g-adjectives-basic, g-genitive-stem-gradation]
    topics: [t-shopping, t-opinions-wishes]
  - id: g-adverbs-from-adjectives
    level: A2
    prereqs: [g-comparison]
    topics: [t-opinions-wishes, t-weather]
  - id: g-numbers-declined
    level: A2
    prereqs: [g-numbers-cardinal, g-full-case-system]
    topics: [t-numbers-prices, t-public-services]
  - id: g-time-cases-extended
    level: A2
    prereqs: [g-time-expressions-cases, g-translative-terminative-essive, g-numbers-declined]
    topics: [t-time-calendar, t-public-services]
  - id: g-dates-years
    level: A2
    prereqs: [g-ordinals-dates, g-numbers-declined]
    topics: [t-time-calendar, t-culture-events]
  - id: g-quantity-measures
    level: A2
    prereqs: [g-partitive-uses, g-plural-all-cases]
    topics: [t-shopping, t-food-drink]
  - id: g-frequency-adverbs
    level: A2
    prereqs: [g-time-expressions-cases]
    topics: [t-daily-routine, t-free-time]
  - id: g-adverbs-time-manner
    level: A2
    prereqs: [g-time-expressions-cases, g-adjectives-basic]
    topics: [t-daily-routine, t-social-functions]
  - id: g-postpositions
    level: A2
    prereqs: [g-place-words, g-genitive-possession]
    topics: [t-transport-directions, t-housing-renting]
  - id: g-pronoun-variants
    level: A2
    prereqs: [g-pronoun-object-allative]
    topics: [t-social-functions]
  - id: g-demonstratives-quantifiers
    level: A2
    prereqs: [g-pronouns, g-full-case-system]
    topics: [t-shopping, t-housing-renting]
  - id: g-reflexive-ise
    level: A2
    prereqs: [g-demonstratives-quantifiers]
    topics: [t-opinions-wishes]
  - id: g-sentence-types
    level: A2
    prereqs: [g-word-order-v2, g-having-adessive, g-liking, g-feelings-states]
    topics: [t-housing-renting, t-family-people]
  - id: g-total-partial-object
    level: A2
    prereqs: [g-partitive-uses, g-simple-past, g-plural-all-cases]
    topics: [t-past-events, t-food-drink]
  - id: g-questions-extended
    level: A2
    prereqs: [g-questions, g-negation]
    topics: [t-public-services, t-phone-messages]
  - id: g-conjunctions
    level: A2
    prereqs: [g-word-order-v2]
    topics: [t-writing, t-opinions-wishes]
  - id: g-exclamations-kull
    level: A2
    prereqs: [g-conditional]
    topics: [t-opinions-wishes, t-social-functions]
  - id: g-information-structure
    level: A2
    prereqs: [g-sentence-types, g-conjunctions]
    topics: [t-writing, t-past-events]
  - id: g-verb-government
    level: A2
    prereqs: [g-partitive-uses, g-full-case-system]
    topics: [t-job-search, t-public-services]
  - id: g-particle-verbs
    level: A2
    prereqs: [g-verb-government]
    topics: [t-daily-routine, t-job-search]
  - id: g-causative-pairs
    level: A2
    prereqs: [g-verb-government]
    topics: [t-health, t-housing-renting]
  - id: g-derivation
    level: A2
    prereqs: [g-noun-forms-basic, g-adjectives-basic]
    topics: [t-personal-data, t-culture-events]
  - id: g-compounds
    level: A2
    prereqs: [g-derivation]
    topics: [t-housing-renting, t-culture-events]
```

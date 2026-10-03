import type { Dialogue, Item, Lesson, SoundPair } from "@/contracts/content";

export const LESSON_FIXTURE: Lesson = {
  id: "kas-questions",
  title: "Asking yes-or-no questions",
  situation: "Checking whether someone speaks your language.",
  grammar:
    "<p>Put <b>kas</b> in front. Nothing else moves.</p>" +
    '<span class="et">Sa räägid eesti keelt.</span>' +
    '<span class="arrow" aria-hidden="true">↓</span>' +
    '<span class="et"><span class="chip">Kas</span> sa räägid eesti keelt?</span>',
  sound: {
    note: "<p>The letter <b>õ</b> sits between o and u, with the lips spread.</p>",
    pairs: [
      {
        tag: "s:o-õ",
        words: [
          { et: "kore", en: "nice" },
          { et: "kõre", en: "hoarse" },
        ],
      },
    ],
  },
  items: [
    {
      id: "kas-sa-raagid-inglise-keelt",
      et: "Kas sa räägid inglise keelt?",
      en: "Do you speak English?",
      tags: ["g:kas-questions"],
      words: ["kas", "rääkima", "inglise", "keel"],
    },
    {
      id: "jah-natuke",
      et: "Jah, natuke.",
      en: "Yes, a little.",
      tags: ["t:basics"],
      words: ["jah", "natuke"],
    },
    {
      id: "ma-ei-saa-aru",
      et: "Ma ei saa aru.",
      en: "I don't understand.",
      tags: ["t:basics"],
      words: ["ma", "ei", "saama", "aru"],
    },
    {
      id: "palun-korda",
      et: "Palun korda.",
      en: "Please say that again.",
      tags: ["t:basics"],
      words: ["palun", "kordama"],
    },
  ],
  shadow: ["Kas sa räägid inglise keelt?"],
};

/** Round 7 cards: three grammar paragraphs (the second with a table), two sound paragraphs, one pair. */
export const CARDS_LESSON_FIXTURE: Lesson = {
  ...LESSON_FIXTURE,
  id: "cards-lesson",
  title: "Hello and goodbye",
  grammar:
    "<p>Good news first: Estonian is written the way it sounds.</p>" +
    "<p>Four vowels are new:</p>" +
    "<table><tr><td><b>ä</b></td><td>like the <i>a</i> in <i>cat</i></td><td><i>päev</i></td></tr>" +
    "<tr><td><b>ö</b></td><td>the vowel of <i>bird</i></td><td><i>öö</i></td></tr></table>" +
    "<p><b>Stress is always on the first syllable</b>: <i>TE-re</i>.</p>",
  sound: {
    note:
      "<p><b>õ</b> vs <b>o</b>: for <i>o</i> your lips are round.</p>" +
      "<p>For <i>õ</i> they are flat.</p>",
    pairs: [
      {
        tag: "s:o-õ",
        words: [
          { et: "kore", en: "nice" },
          { et: "kõre", en: "hoarse" },
        ],
      },
    ],
  },
};

/** u09-1 (content/unit-09.json): one paragraph and the first three rows of its six-cell table. */
export const WIDE_TABLE_LESSON_FIXTURE: Lesson = {
  ...LESSON_FIXTURE,
  id: "wide-table-lesson",
  title: "On and at",
  grammar:
    "<p>The first use is the English <i>on</i>: on a surface.</p>" +
    "<table><tr><td><i>laud</i></td><td><i>laua</i></td><td><i>laua<b>l</b></i></td><td><i>laua<b>le</b></i></td><td><i>laua<b>lt</b></i></td><td>table</td></tr>" +
    "<tr><td><i>töö</i></td><td><i>töö</i></td><td><i>töö<b>l</b></i></td><td><i>töö<b>le</b></i></td><td><i>töö<b>lt</b></i></td><td>work</td></tr>" +
    "<tr><td><i>turg</i></td><td><i>turu</i></td><td><i>turu<b>l</b></i></td><td><i>turu<b>le</b></i></td><td><i>turu<b>lt</b></i></td><td>market</td></tr></table>",
};

/** The cards fixture with `count` phrases, "Fraas 1" to "Fraas n" (for the grouping of a long lesson). */
export function lessonWithItems(count: number): Lesson {
  const items: Item[] = Array.from({ length: count }, (_, n) => ({
    id: `fraas-${String(n + 1)}`,
    et: `Fraas ${String(n + 1)}`,
    en: `Phrase ${String(n + 1)}`,
    tags: ["t:basics"],
    words: ["fraas"],
  }));
  return { ...CARDS_LESSON_FIXTURE, items };
}

/** Audio paths keyed by Estonian text, the shape of `audio` in src/generated/content.ts. */
export const AUDIO_FIXTURE: Readonly<Record<string, string>> = {
  "Kas sa räägid inglise keelt?": "/audio/fixture-kas.m4a",
  "Jah, natuke.": "/audio/fixture-jah.m4a",
  "Ma ei saa aru.": "/audio/fixture-aru.m4a",
  "Palun korda.": "/audio/fixture-korda.m4a",
  kore: "/audio/fixture-kore.m4a",
  kõre: "/audio/fixture-kore-o.m4a",
  // The phrases of `lessonWithItems`.
  ...Object.fromEntries(
    Array.from({ length: 16 }, (_, n) => [
      `Fraas ${String(n + 1)}`,
      `/audio/fixture-fraas-${String(n + 1)}.m4a`,
    ]),
  ),
};

/** Word tiles card for "I don't understand." (round 5, exercise 4). */
export const TILES_FIXTURE = {
  prompt: "I don't understand.",
  words: ["saa", "on", "Ma", "aru", "sa", "ei"],
  answer: "Ma ei saa aru.",
  translation: "I don't understand.",
} as const;

/** Typing card for "Do you speak English?" (round 5, exercise 5). */
export const TYPING_FIXTURE = {
  prompt: "Do you speak English?",
  answer: "Kas sa räägid inglise keelt?",
  // "raagid" typed without the accent: the ä is marked.
  almostTyped: "Kas sa raagid inglise keelt?",
  almostMarked: [{ text: "Kas sa r" }, { text: "ää", wrong: true }, { text: "gid inglise keelt?" }],
  wrongTyped: "Sa oled inglise",
} as const;

/** Fill the gap: "Ma {} eesti keelt." (round 5, exercise 6). */
export const CLOZE_FIXTURE = {
  prompt: "I speak Estonian.",
  before: "Ma",
  after: "eesti keelt.",
  hint: "rääkima, to speak",
  word: "räägin",
  answer: "Ma räägin eesti keelt.",
  translation: "I speak Estonian.",
  almostTyped: "raagin",
  almostMarked: [{ text: "Ma r" }, { text: "ää", wrong: true }, { text: "gin eesti keelt." }],
  wrongTyped: "olen",
} as const;

/** Dictation of "Ma ei saa aru." */
export const DICTATION_FIXTURE = {
  audioSrc: "/audio/fixture-aru.m4a",
  answer: "Ma ei saa aru.",
  almostTyped: "Ma ei sa aru.",
  almostMarked: [{ text: "Ma ei s" }, { text: "aa", wrong: true }, { text: " aru." }],
  wrongTyped: "Ma ei tea",
} as const;

/** Sound drill, õ against o (round 5, exercise 7). The word that plays is kõrv. */
export const DRILL_FIXTURE: {
  pair: SoundPair;
  target: 0 | 1;
  audioSrc: string;
  notes: { right: string; wrong: string };
} = {
  pair: {
    tag: "s:o-õ",
    words: [
      { et: "korv", en: "basket" },
      { et: "kõrv", en: "ear" },
    ],
  },
  target: 1,
  audioSrc: "/audio/fixture-kore-o.m4a",
  notes: {
    right: "õ sits between o and u, with the lips spread instead of rounded.",
    wrong: "For õ the lips stay spread, for o they round. Play both again and listen for it.",
  },
};

/** "Kohvikus", the dialogue in round 5 (screen 8). The learner's lines are Sina's. */
export const DIALOGUE_FIXTURE: Dialogue = {
  id: "kohvikus",
  title: "Kohvikus",
  lines: [
    { who: "Mari", et: "Tere! Mida sa soovid?", en: "Hi! What would you like?" },
    { who: "Sina", et: "Üks kohv, palun.", en: "A coffee, please." },
    { who: "Mari", et: "Piimaga?", en: "With milk?" },
    { who: "Sina", et: "Jah, natuke. Kui palju see maksab?", en: "Yes, a little. How much is it?" },
    { who: "Mari", et: "Kaks eurot.", en: "Two euros." },
    { who: "Sina", et: "Aitäh!", en: "Thanks!" },
  ],
  questions: [],
};

export const DIALOGUE_AUDIO_FIXTURE: Readonly<Record<string, string>> = {
  "Tere! Mida sa soovid?": "/audio/fixture-d1.m4a",
  "Üks kohv, palun.": "/audio/fixture-d2.m4a",
  "Piimaga?": "/audio/fixture-d3.m4a",
  "Jah, natuke. Kui palju see maksab?": "/audio/fixture-d4.m4a",
  "Kaks eurot.": "/audio/fixture-d5.m4a",
  "Aitäh!": "/audio/fixture-d6.m4a",
};

// The 2026-10-01 diagnosis, rebuilt for the planner pace tests: unit 1 shaped
// like the real content/unit-01.json (its live item ids, lesson sizes 13, 12
// and 11, the sound tags of its notes; texts are placeholders, since a domain
// test may not import content/) and the event dump of a guest who got u01-1,
// u01-2 and u01-3 in 3.6 minutes with Good tile answers of 2–4 s each.
import type { Content, Item, SoundPair } from "@/contracts/content";
import { eventSchema, type ProgressEvent } from "@/contracts/events";

const item = (id: string, tags: string[]): Item => ({
  id,
  et: `et ${id}`,
  en: `en ${id}`,
  tags,
  words: [id],
});

const pair = (tag: string, a: string, b: string): SoundPair => ({
  tag,
  words: [
    { et: a, en: `en ${a}` },
    { et: b, en: `en ${b}` },
  ],
});

const lesson = (
  id: string,
  ids: readonly string[],
  tags: string[],
  pairs: SoundPair[] = [],
): Content["units"][number]["lessons"][number] => ({
  id,
  title: `Lesson ${id}`,
  situation: "Somewhere",
  grammar: "<p>none</p>",
  ...(pairs.length ? { sound: { note: "<p>Listen.</p>", pairs } } : {}),
  items: ids.map((i) => item(i, tags)),
  shadow: [],
});

const PACE_LESSON_ITEMS = {
  "u01-1": [
    "c01-1-01",
    "c01-1-02",
    "c01-1-03",
    "c01-1-04",
    "c01-1-05",
    "c01-1-06",
    "d01-01",
    "c01-1-07",
    "d01-08",
    "c01-1-08",
    "u01-2-08",
    "u01-2-09",
    "c01-1-09",
  ],
  "u01-2": [
    "c01-2-01",
    "c01-2-02",
    "c01-2-03",
    "c01-2-04",
    "c01-2-05",
    "u01-2-01",
    "c01-2-06",
    "c01-2-07",
    "c01-2-08",
    "c01-2-09",
    "u01-2-06",
    "u01-2-07",
  ],
  "u01-3": [
    "d01-06",
    "d01-07",
    "c01-3-01",
    "c01-3-02",
    "u01-2-05",
    "c01-3-03",
    "u01-2-03",
    "d01-05",
    "d01-04",
    "c01-3-04",
    "c01-3-05",
  ],
} as const;

export const PACE_CONTENT: Content = {
  units: [
    {
      unit: 1,
      title: "Unit 1",
      goal: "Say hello",
      lessons: [
        lesson(
          "u01-1",
          PACE_LESSON_ITEMS["u01-1"],
          ["t:greetings", "g:sounds-alphabet"],
          [pair("s:o-tilde", "sõna", "sona"), pair("s:umlaut", "müüa", "muua")],
        ),
        lesson(
          "u01-2",
          PACE_LESSON_ITEMS["u01-2"],
          ["t:survival", "g:sound-length"],
          [pair("s:length", "sada", "saada"), pair("s:stops", "kabi", "kapi")],
        ),
        lesson("u01-3", PACE_LESSON_ITEMS["u01-3"], ["t:not-understanding", "g:sound-length"]),
      ],
      dialogue: {
        id: "u01-dialogue",
        title: "At the desk",
        lines: [{ who: "A", et: "Tere!", en: "Hello!" }],
        questions: [],
      },
    },
  ],
  tags: {
    "t:greetings": "Greetings",
    "t:survival": "Survival",
    "t:not-understanding": "Not understanding",
    "g:sounds-alphabet": "Sounds and letters",
    "g:sound-length": "Sound length",
    "s:o-tilde": "The õ sound",
    "s:umlaut": "ä, ö and ü",
    "s:length": "Sound length",
    "s:stops": "b, d, g and p, t, k",
  },
};

// 2026-10-01 18:00 in Tallinn (+180), the start of the guest's 10-minute session.
export const PACE_START = Date.UTC(2026, 9, 1, 15, 0);
export const PACE_OFFSET = 180;
// Reading a lesson's intro screen: three of them and 25 answers made 3.6 minutes.
export const PACE_INTRO_MS = 47_000;
// The guest's nth answer time: 3, 4, 2, 3, 4, 2 … s, 3 s on average.
export const paceAnswerMs = (n: number): number => 2_000 + ((n + 1) % 3) * 1_000;

// Event ids are FSRS fuzz seeds, so each run numbers its own from zero.
export function paceEventMaker() {
  let seq = 0;
  return (at: number, kind: string, ref: string, data: object): ProgressEvent => {
    const n = (seq++).toString(16).padStart(12, "0");
    const id = `01924a3b-2c1d-7000-8abc-${n}`;
    return eventSchema.parse({ id, at, offsetMin: PACE_OFFSET, kind, ref, data });
  };
}

export type PaceEventMaker = ReturnType<typeof paceEventMaker>;

// The dump: each lesson, its intro read, then one Good tile answer per item.
// The next lesson event follows the last answer at once.
export function paceDump(make: PaceEventMaker): ProgressEvent[] {
  const events: ProgressEvent[] = [];
  let at = PACE_START;
  let answers = 0;
  for (const [lessonId, ids] of Object.entries(PACE_LESSON_ITEMS)) {
    events.push(make(at, "lesson", lessonId, {}));
    at += PACE_INTRO_MS;
    if (lessonId === "u01-3") break;
    for (const ref of ids) {
      const ms = paceAnswerMs(answers++);
      at += ms;
      events.push(make(at, "answer", ref, { mode: "tiles", result: "ok", rating: 3, ms }));
    }
  }
  return events;
}

import { describe, expect, it } from "vitest";

import { type Content, contentSchema, unitSchema } from "@/contracts/content";

// Shaped like the old lessons/unit-01.json, trimmed.
const content: Content = {
  tags: {
    "g:olema": "olema (to be)",
    "t:social": "Meeting people",
    "s:length": "Sound: short vs long",
  },
  units: [
    {
      unit: 1,
      title: "Hello, it's me",
      goal: "Introduce yourself.",
      lessons: [
        {
          id: "u01-2",
          title: "Survival phrases",
          situation: "Keeping a conversation alive.",
          grammar: "<p><b>mis</b> vs <b>mida</b></p>",
          sound: {
            note: "<p>Three lengths.</p>",
            pairs: [
              {
                tag: "s:length",
                words: [
                  { et: "lina", en: "linen" },
                  { et: "linna", en: "of the city" },
                ],
              },
            ],
          },
          items: [
            {
              id: "u01-2-02",
              et: "Mis see on?",
              en: "What is this?",
              tags: ["t:social", "g:olema"],
              words: ["mis"],
            },
            {
              id: "u01-5-01",
              et: "ma",
              en: "I",
              alt: ["mina"],
              strict: true,
              tags: ["g:olema"],
              words: ["mina"],
            },
            {
              id: "u01-4-02",
              et: "Ta on õpetaja.",
              en: "She is a teacher.",
              cloze: "on",
              hint: "olema, ta",
              note: "No gender.",
              tags: ["g:olema"],
              words: ["tema"],
              removed: true,
            },
          ],
          shadow: ["Vabandust, mida see tähendab?"],
        },
      ],
      dialogue: {
        id: "u01-dialogue",
        title: "At a tandem evening",
        lines: [{ who: "Kadri", et: "Tere!", en: "Hi!" }],
        questions: [{ q: "Where is she from?", options: ["Tartu", "Tallinn"], answer: 0 }],
      },
    },
  ],
};

const roundTrip = (value: unknown) => contentSchema.parse(JSON.parse(JSON.stringify(value)));

describe("content schema", () => {
  it("round-trips a unit through JSON", () => {
    expect(roundTrip(content)).toEqual(content);
  });

  const unit = content.units[0];

  it("rejects an unknown field, so typos in unit files fail", () => {
    expect(() => unitSchema.parse({ ...unit, titel: "x" })).toThrow();
  });

  it("rejects an item id with capitals or spaces", () => {
    const lesson = unit?.lessons[0];
    const item = lesson?.items[0];
    const bad = { ...unit, lessons: [{ ...lesson, items: [{ ...item, id: "U01 2" }] }] };
    expect(() => unitSchema.parse(bad)).toThrow();
  });

  it("rejects removed: false, removed is only ever true", () => {
    const lesson = unit?.lessons[0];
    const item = lesson?.items[0];
    const bad = { ...unit, lessons: [{ ...lesson, items: [{ ...item, removed: false }] }] };
    expect(() => unitSchema.parse(bad)).toThrow();
  });

  it("rejects a dialogue answer index past the options", () => {
    const dialogue = unit?.dialogue;
    const bad = {
      ...unit,
      dialogue: { ...dialogue, questions: [{ q: "?", options: ["a", "b"], answer: 2 }] },
    };
    expect(() => unitSchema.parse(bad)).toThrow();
  });

  it("rejects a sound pair with three words", () => {
    const lesson = unit?.lessons[0];
    const words = [
      { et: "a", en: "a" },
      { et: "b", en: "b" },
      { et: "c", en: "c" },
    ];
    const bad = {
      ...unit,
      lessons: [{ ...lesson, sound: { note: "<p>x</p>", pairs: [{ tag: "s:length", words }] } }],
    };
    expect(() => unitSchema.parse(bad)).toThrow();
  });
});

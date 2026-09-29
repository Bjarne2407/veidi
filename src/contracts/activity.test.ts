import { describe, expect, it } from "vitest";

import { type Activity, activitySchema } from "@/contracts/activity";

const pair = {
  tag: "s:length",
  words: [
    { et: "lina", en: "linen" },
    { et: "linna", en: "of the city" },
  ],
} as const satisfies Extract<Activity, { kind: "sound" }>["pairs"][number];

const samples: Activity[] = [
  { kind: "card", id: "d01-06", mode: "tiles", isExtra: false },
  { kind: "card", id: "u01-4-02", mode: "cloze", isExtra: true, focus: "g:olema" },
  {
    kind: "lesson",
    lesson: {
      id: "u01-1",
      title: "Who you are",
      situation: "Meeting people.",
      grammar: "<p>olema</p>",
      items: [
        {
          id: "d01-03",
          et: "Ma olen tudeng.",
          en: "I'm a student.",
          tags: ["t:social"],
          words: ["mina"],
        },
      ],
      shadow: [],
    },
  },
  {
    kind: "dialogue",
    unit: 1,
    dialogue: {
      id: "u01-dialogue",
      title: "At a tandem evening",
      lines: [{ who: "Kadri", et: "Tere!", en: "Hi!" }],
      questions: [],
    },
  },
  { kind: "sound", tag: "s:length", pairs: [pair] },
];

const roundTrip = (value: unknown) => activitySchema.parse(JSON.parse(JSON.stringify(value)));

describe("activity schema", () => {
  it.each(samples.map((a) => [a.kind, a] as const))(
    "round-trips a %s activity through JSON",
    (_kind, activity) => {
      expect(roundTrip(activity)).toEqual(activity);
    },
  );

  it("rejects a card in a mode the planner never picks", () => {
    expect(() =>
      roundTrip({ kind: "card", id: "d01-06", mode: "speak", isExtra: false }),
    ).toThrow();
  });

  it("rejects a sound drill without pairs", () => {
    expect(() => roundTrip({ kind: "sound", tag: "s:length", pairs: [] })).toThrow();
  });
});

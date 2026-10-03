import { v4 as uuidv4, v7 as uuidv7 } from "uuid";
import { describe, expect, it } from "vitest";

import { eventSchema, type ProgressEvent, RATING } from "@/contracts/events";

const at = 1_790_000_000_000;
const offsetMin = 180;

const samples: ProgressEvent[] = [
  {
    id: uuidv7(),
    at,
    offsetMin,
    kind: "answer",
    ref: "u01-2-03",
    data: {
      mode: "produce",
      result: "almost",
      rating: RATING.hard,
      ms: 5400,
      answer: "Mida se tähendab",
    },
  },
  {
    id: uuidv7(),
    at,
    offsetMin,
    kind: "answer",
    ref: "d01-06",
    data: { mode: "tiles", result: "ok", rating: RATING.good, ms: 3100 },
  },
  { id: uuidv7(), at, offsetMin, kind: "sound", ref: "s:length", data: { isCorrect: false } },
  { id: uuidv7(), at, offsetMin, kind: "dialogue", ref: "u01-dialogue", data: { score: 2, of: 3 } },
  { id: uuidv7(), at, offsetMin, kind: "lesson", ref: "u01-1", data: {} },
  { id: uuidv7(), at, offsetMin, kind: "time", ref: "session", data: { ms: 600_000 } },
  {
    id: uuidv7(),
    at,
    offsetMin,
    kind: "test",
    ref: "unit",
    data: {
      unit: 1,
      mode: "gate",
      asked: ["u01-1-01", "u01-2-03", "d01-06"],
      almost: ["u01-2-03"],
      missed: ["d01-06"],
    },
  },
];

const testData = (data: Record<string, unknown>) => ({
  ...samples[6],
  data: { ...samples[6]!.data, ...data },
});

const roundTrip = (value: unknown) => eventSchema.parse(JSON.parse(JSON.stringify(value)));

describe("event schema", () => {
  it.each(samples.map((e) => [e.kind, e] as const))(
    "round-trips a %s event through JSON",
    (_kind, event) => {
      expect(roundTrip(event)).toEqual(event);
    },
  );

  it("rejects an id that is not a UUIDv7", () => {
    expect(() => roundTrip({ ...samples[4], id: uuidv4() })).toThrow();
  });

  it("rejects an unknown kind", () => {
    expect(() => roundTrip({ ...samples[4], kind: "streak" })).toThrow();
  });

  it("rejects a rating outside 1 to 4", () => {
    const answer = samples[1];
    expect(() =>
      roundTrip({ ...answer, data: { mode: "tiles", result: "ok", rating: 5, ms: 1 } }),
    ).toThrow();
  });

  it("rejects data that belongs to another kind", () => {
    expect(() => roundTrip({ ...samples[2], data: { score: 1, of: 2 } })).toThrow();
  });

  it("rejects a dialogue score above the question count", () => {
    expect(() => roundTrip({ ...samples[3], data: { score: 4, of: 3 } })).toThrow();
  });

  it("rejects fractional milliseconds", () => {
    expect(() => roundTrip({ ...samples[5], at: at + 0.5 })).toThrow();
  });

  it("rejects an event without a UTC offset", () => {
    const { offsetMin: _offsetMin, ...withoutOffset } = samples[5]!;
    expect(() => roundTrip(withoutOffset)).toThrow();
  });

  it("accepts offsets from UTC-12 to UTC+14, west of UTC negative", () => {
    for (const offset of [-720, -300, 0, 60, 180, 330, 840]) {
      expect(roundTrip({ ...samples[5], offsetMin: offset }).offsetMin).toBe(offset);
    }
  });

  it("accepts a test-out with nothing missed", () => {
    const event = testData({ mode: "out", almost: [], missed: [] });
    expect(roundTrip(event)).toEqual(event);
  });

  it("rejects a test with a missed or almost item that was not asked", () => {
    expect(() => roundTrip(testData({ missed: ["u01-3-01"] }))).toThrow();
    expect(() => roundTrip(testData({ almost: ["u01-3-01"] }))).toThrow();
  });

  it("rejects a test that repeats an item or has one both almost and missed", () => {
    expect(() =>
      roundTrip(testData({ asked: ["u01-1-01", "u01-1-01"], almost: [], missed: [] })),
    ).toThrow();
    expect(() => roundTrip(testData({ missed: ["d01-06", "d01-06"] }))).toThrow();
    expect(() => roundTrip(testData({ almost: ["d01-06"], missed: ["d01-06"] }))).toThrow();
  });

  it("rejects a test with no item or more than 20 asked, a unit outside 1 to 99 or an unknown mode", () => {
    const many = Array.from({ length: 21 }, (_, i) => `u01-1-${String(i + 1).padStart(2, "0")}`);
    expect(() => roundTrip(testData({ asked: [], almost: [], missed: [] }))).toThrow();
    expect(() => roundTrip(testData({ asked: many, almost: [], missed: [] }))).toThrow();
    expect(() => roundTrip(testData({ unit: 0 }))).toThrow();
    expect(() => roundTrip(testData({ unit: 100 }))).toThrow();
    expect(() => roundTrip(testData({ mode: "practice" }))).toThrow();
    expect(() => roundTrip({ ...samples[6], ref: "u01" })).toThrow();
  });

  it("rejects offsets outside UTC-12 to UTC+14 and fractional minutes", () => {
    for (const offset of [-721, 841, 180.5]) {
      expect(() => roundTrip({ ...samples[5], offsetMin: offset })).toThrow();
    }
  });
});

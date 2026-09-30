import { describe, expect, it } from "vitest";

import { eventSchema, type ProgressEvent } from "@/contracts/events";
import { type ProgressState, progressStateSchema } from "@/contracts/progress";
import {
  AT,
  BIG_CONTENT,
  CONTENT,
  deepFreeze,
  lessonEvent,
  nextId,
  SOUND_TAGS,
} from "@/domain/__fixtures__/reducer-content";
import { apply, emptyState, replay } from "@/domain/reducer";

// Seeded PRNG (mulberry32): the same seed gives the same events on every run.
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4_294_967_296;
  };
}

type Rand = () => number;
const int = (rand: Rand, n: number) => Math.floor(rand() * n);
const pick = <T>(rand: Rand, xs: readonly T[]): T => xs[int(rand, xs.length)]!;
const hex = (rand: Rand, digits: number) =>
  Array.from({ length: digits }, () => int(rand, 16).toString(16)).join("");

// A UUIDv7 as a client makes it: 48-bit ms timestamp, version 7, variant 10xx.
function uuidV7(rand: Rand, atMs: number): string {
  const ts = atMs.toString(16).padStart(12, "0");
  const variant = pick(rand, ["8", "9", "a", "b"]);
  return `${ts.slice(0, 8)}-${ts.slice(8)}-7${hex(rand, 3)}-${variant}${hex(rand, 3)}-${hex(rand, 12)}`;
}

const OFFSETS = [180, 120, -300, 0];
const LESSONS = BIG_CONTENT.units.flatMap((unit) => unit.lessons);
const DIALOGUES = BIG_CONTENT.units.map((unit) => unit.dialogue!.id);

// Ref and data of an answer: mostly correct, now and then on an unknown item.
function answerFields(rand: Rand, items: readonly string[]) {
  const data = {
    mode: pick(rand, ["tiles", "produce", "cloze", "dictate"] as const),
    result: pick(rand, ["ok", "ok", "ok", "almost", "wrong"] as const),
    rating: 1 + int(rand, 4),
    ms: 300 + int(rand, 20_000),
    ...(rand() < 0.7 ? { answer: `answer ${hex(rand, 1 + int(rand, 8))}` } : {}),
  };
  return { ref: rand() < 0.03 ? "u99-gone" : pick(rand, items), data };
}

// A plausible log: a new lesson every ~60 events, answers on introduced items
// (a few on removed or unknown ones), sound picks, dialogues and time. About
// one event in eight shares its `at` with the one before.
function generateEvents(seed: number, count: number): ProgressEvent[] {
  const rand = mulberry32(seed);
  const items: string[] = [];
  const events: ProgressEvent[] = [];
  let at = AT;
  let nextLesson = 0;
  for (let n = 0; n < count; n++) {
    if (rand() >= 0.125) at += 1 + int(rand, 90_000);
    const base = { id: uuidV7(rand, at), at, offsetMin: pick(rand, OFFSETS) };
    const roll = rand();
    let event: object;
    if (items.length === 0 || (roll < 0.02 && nextLesson < LESSONS.length)) {
      const lesson = LESSONS[nextLesson++ % LESSONS.length]!;
      items.push(...lesson.items.map((item) => item.id));
      event = { ...base, kind: "lesson", ref: lesson.id, data: {} };
    } else if (roll < 0.8) {
      event = { ...base, kind: "answer", ...answerFields(rand, items) };
    } else if (roll < 0.88) {
      const ref = rand() < 0.1 ? "s:dropped" : pick(rand, SOUND_TAGS);
      event = { ...base, kind: "sound", ref, data: { isCorrect: rand() < 0.7 } };
    } else if (roll < 0.92) {
      const of = 1 + int(rand, 6);
      const ref = rand() < 0.1 ? "u99-dialogue" : pick(rand, DIALOGUES);
      event = { ...base, kind: "dialogue", ref, data: { score: int(rand, of + 1), of } };
    } else {
      event = { ...base, kind: "time", ref: "session", data: { ms: 1 + int(rand, 600_000) } };
    }
    events.push(eventSchema.parse(event));
  }
  return events;
}

function shuffled<T>(xs: readonly T[], seed: number): T[] {
  const rand = mulberry32(seed);
  const out = [...xs];
  for (let i = out.length - 1; i > 0; i--) {
    const j = int(rand, i + 1);
    [out[i], out[j]] = [out[j]!, out[i]!];
  }
  return out;
}

const SEEDS = [1, 2, 7, 42, 2026];

describe("replay", () => {
  describe.each(SEEDS)("with generated events, seed %i", (seed) => {
    const events = generateEvents(seed, 800);
    const state = replay(events, BIG_CONTENT);

    it("uses the events it was given (sanity check on the generator)", () => {
      expect(Object.keys(state.cards).length).toBeGreaterThan(20);
      expect(Object.values(state.cards).some((card) => card.reps > 0)).toBe(true);
      expect(Object.keys(state.dialogues).length).toBeGreaterThan(0);
      expect(state.cards).not.toHaveProperty("u99-gone");
    });

    it("gives a valid ProgressState", () => {
      expect(progressStateSchema.parse(state)).toEqual(state);
    });

    it("gives deep-equal state when run twice", () => {
      expect(replay(events, BIG_CONTENT)).toEqual(state);
    });

    it.each([1, 2, 3, 4])("gives the same state for shuffled input %i", (shuffle) => {
      expect(replay(shuffled(events, seed * 100 + shuffle), BIG_CONTENT)).toEqual(state);
    });

    it("neither mutates nor reorders its input", () => {
      const input = shuffled(events, seed);
      const before = structuredClone(input);
      deepFreeze(input);
      replay(input, BIG_CONTENT);
      expect(input).toEqual(before);
    });

    it("counts an event that appears twice once", () => {
      const doubled = [...events, ...events.filter((_, n) => n % 3 === 0)];
      expect(replay(shuffled(doubled, seed), BIG_CONTENT)).toEqual(state);
    });

    it("equals apply folded over the events sorted by (at, id)", () => {
      const sorted = [...events].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
      const folded = sorted.reduce<ProgressState>(
        (s, event) => apply(s, event, BIG_CONTENT),
        emptyState(),
      );
      expect(state).toEqual(folded);
    });
  });

  it("orders events with the same at by id, so the higher id wins", () => {
    const dialogue = (id: string, score: number) =>
      eventSchema.parse({
        id,
        at: AT,
        offsetMin: 180,
        kind: "dialogue",
        ref: "u01-dialogue",
        data: { score, of: 5 },
      });
    const low = dialogue(nextId(), 1);
    const high = dialogue(nextId(), 4);
    expect(replay([high, low], CONTENT).dialogues["u01-dialogue"]?.score).toBe(4);
    expect(replay([low, high], CONTENT).dialogues["u01-dialogue"]?.score).toBe(4);
  });

  it("compares ids by code unit, not by locale", () => {
    // Uppercase sorts before lowercase by code unit; localeCompare disagrees.
    const upper = "01923b4c-5d6e-7000-8abc-0123456789AB";
    const lower = "01923b4c-5d6e-7000-8abc-0123456789ab";
    const time = (id: string, ms: number) =>
      eventSchema.parse({
        id,
        at: AT,
        offsetMin: 180,
        kind: "dialogue",
        ref: "u01-dialogue",
        data: { score: ms, of: 9 },
      });
    expect(replay([time(lower, 2), time(upper, 1)], CONTENT).dialogues["u01-dialogue"]?.score).toBe(
      2,
    );
  });

  it("counts a lesson introduced on two devices once, on its first day", () => {
    const events = [
      lessonEvent("u01-1"),
      lessonEvent("u01-1", AT + 60_000),
      lessonEvent("u01-1", AT + 86_400_000),
    ];
    const state = replay(events, CONTENT);
    expect(state.lessons).toEqual({ "u01-1": "2026-09-30" });
    expect(state.days).toEqual({
      "2026-09-30": { practiceMs: 0, reviews: 0, correct: 0, fresh: 2 },
    });
    expect(state.cards["u01-tere"]?.introducedAtMs).toBe(AT);
  });

  it("counts an id once even when its copies differ in at and data", () => {
    const id = nextId();
    const answer = (at: number, result: "ok" | "wrong") =>
      eventSchema.parse({
        id,
        at,
        offsetMin: 180,
        kind: "answer",
        ref: "u01-tere",
        data: { mode: "produce", result, rating: result === "ok" ? 3 : 1, ms: 1200 },
      });
    // Another answer sits between the copies, so they are not neighbours.
    const between = eventSchema.parse({ ...answer(AT + 86_400_000, "ok"), id: nextId() });
    const base = [lessonEvent("u01-1"), between];
    const first = answer(AT + 60_000, "ok");
    const later = answer(AT + 2 * 86_400_000, "wrong");
    const alone = replay([...base, first], CONTENT);
    expect(replay([...base, later], CONTENT)).not.toEqual(alone);
    expect(replay([...base, first, later], CONTENT)).toEqual(alone);
    expect(replay([later, first, ...base], CONTENT)).toEqual(alone);
  });

  it("gives the empty state for no events", () => {
    expect(replay([], CONTENT)).toEqual(emptyState());
  });

  // Wall-clock bound: under parallel CI load one slow run can miss it, so a
  // miss is retried; the bound itself stays.
  it("replays 3,000 generated events in under 50 ms", { retry: 2 }, () => {
    const events = generateEvents(99, 3000);
    replay(events, BIG_CONTENT); // warm-up: JIT and the content index
    let bestMs = Infinity;
    for (let run = 0; run < 5; run++) {
      const start = performance.now();
      replay(events, BIG_CONTENT);
      bestMs = Math.min(bestMs, performance.now() - start);
    }
    console.info(`replay of 3,000 events: best of 5 runs ${bestMs.toFixed(1)} ms`);
    expect(bestMs).toBeLessThan(50);
  });
});

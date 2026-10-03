import { v7 as uuidv7 } from "uuid";
import { describe, expect, it, vi } from "vitest";

import type * as Notes from "@/client/kannel-notes";
import { SCALE, WRONG_NOTE } from "@/client/kannel-notes";
import { createSessionController, type SessionController } from "@/client/session-controller";
import { createKannel } from "@/client/sound";
import type { CardActivity } from "@/contracts/activity";
import { contentSchema } from "@/contracts/content";
import { eventSchema, type ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import type { SessionKind } from "@/domain/planner";
import { emptyState, replay } from "@/domain/reducer";
import { content as generated } from "@/generated/content";

// The real note logic, with each pitch it picks recorded so the test can read them.
const played = vi.hoisted(() => [] as number[]);
vi.mock("@/client/kannel-notes", async (importOriginal) => {
  const actual = await importOriginal<typeof Notes>();
  return {
    ...actual,
    nextAnswer: (run: number, result: Parameters<typeof actual.nextAnswer>[1]) => {
      const answer = actual.nextAnswer(run, result);
      played.push(answer.freq);
      return answer;
    },
  };
});

/** Just enough Web Audio for the kannel to run without sound. */
function silentAudio(): AudioContext {
  const node = { connect: vi.fn(), gain: { value: 0 }, frequency: { value: 0 }, type: "" };
  const audio = {
    state: "running",
    sampleRate: 8000,
    currentTime: 0,
    destination: {},
    createBuffer: () => ({ copyToChannel: vi.fn() }),
    createBufferSource: () => ({ ...node, start: vi.fn(), buffer: undefined }),
    createBiquadFilter: () => node,
    createGain: () => node,
  };
  return audio as unknown as AudioContext;
}

const CONTENT = contentSchema.parse(generated);
const FIRST_LESSON = CONTENT.units[0]?.lessons[0];
const START = Date.UTC(2026, 0, 5, 10, 0, 0);
const OFFSET_MIN = 120;
const ANSWER_MS = 8_000;
const LESSON_MS = 45_000;

interface Rig {
  controller: SessionController;
  events: ProgressEvent[];
  clock: { ms: number };
}

function stamped(input: object, at: number): ProgressEvent {
  return eventSchema.parse({ ...input, id: uuidv7(), at, offsetMin: OFFSET_MIN });
}

// Progress after lesson 1 was introduced an hour before, the same day.
function afterLessonOne(): ProgressState {
  const lesson = { kind: "lesson", ref: FIRST_LESSON?.id, data: {} };
  return replay([stamped(lesson, START - 3_600_000)], CONTENT);
}

function rig(kind: SessionKind | undefined, progress = emptyState()): Rig {
  const clock = { ms: START };
  const events: ProgressEvent[] = [];
  const controller = createSessionController({
    content: CONTENT,
    progress,
    ...(kind ? { kind } : {}),
    now: () => clock.ms,
    offsetMin: () => OFFSET_MIN,
    record: (input) => {
      const event = stamped(input, clock.ms);
      events.push(event);
      return event;
    },
  });
  return { controller, events, clock };
}

function rightAnswer(activity: CardActivity): string {
  for (const unit of CONTENT.units) {
    for (const lesson of unit.lessons) {
      const item = lesson.items.find((i) => i.id === activity.id);
      if (item) return activity.mode === "cloze" && item.cloze ? item.cloze : item.et;
    }
  }
  throw new Error("unknown item");
}

// One step of a learner: read lessons, answer cards (every third one wrong),
// pick every sound pair right, get every dialogue question right.
function step({ controller, clock }: Rig, cards: { n: number }): void {
  const activity = controller.current();
  switch (activity?.kind) {
    case "lesson":
      clock.ms += LESSON_MS;
      controller.completeLesson();
      break;
    case "card":
      clock.ms += ANSWER_MS;
      cards.n += 1;
      controller.answerCard(cards.n % 3 === 0 ? "kraaks" : rightAnswer(activity));
      clock.ms += 2_000;
      controller.next();
      break;
    case "sound":
      for (const _ of activity.pairs) {
        clock.ms += 3_000;
        controller.pickSound(true);
      }
      controller.completeSound();
      break;
    case "dialogue":
      clock.ms += 30_000;
      controller.completeDialogue(activity.dialogue.questions.length);
      break;
    case undefined:
      break;
  }
}

function play(r: Rig, maxSteps = 300): void {
  const cards = { n: 0 };
  for (let i = 0; i < maxSteps && !r.controller.isDone(); i++) step(r, cards);
}

const timeSlices = (events: readonly ProgressEvent[]): number[] =>
  events.flatMap((e) => (e.kind === "time" ? [e.data.ms] : []));

const LESSON: SessionKind = { kind: "lesson" };
const REVIEW: SessionKind = { kind: "review" };

describe("session controller, first session from empty progress", () => {
  it("starts with lesson 1 as a lesson session when no kind is given", () => {
    const r = rig(undefined);
    const first = r.controller.current();
    expect(first?.kind === "lesson" && first.lesson.id).toBe(FIRST_LESSON?.id);
    expect(r.controller.session().kind).toEqual(LESSON);
  });

  it("records the lesson, answers and time, and ends on the summary", () => {
    const r = rig(LESSON);
    play(r);
    expect(r.controller.isDone()).toBe(true);
    expect(r.controller.current()).toBeNull();
    expect(r.events[0]?.kind).toBe("lesson");
    expect(r.events.filter((e) => e.kind === "lesson")).toHaveLength(1);
    const answers = r.events.flatMap((e) => (e.kind === "answer" ? [e.data] : []));
    expect(answers.length).toBeGreaterThan(10);
    expect(answers.some((a) => a.result === "wrong" && a.rating === 1)).toBe(true);
    expect(answers.some((a) => a.result === "ok" && a.rating >= 3)).toBe(true);
    expect(answers.every((a) => a.ms === ANSWER_MS)).toBe(true);
  });

  it("lists exactly the events it recorded, in order", () => {
    const r = rig(REVIEW, afterLessonOne());
    play(r);
    expect(r.controller.events()).toEqual(r.events);
    expect(r.events.length).toBeGreaterThan(0);
  });

  it("plans from the state that includes the last event", () => {
    const r = rig(LESSON);
    r.clock.ms += LESSON_MS;
    r.controller.completeLesson();
    expect(Object.keys(r.controller.progress().cards)).toHaveLength(
      FIRST_LESSON?.items.filter((i) => !i.removed).length ?? -1,
    );
    const next = r.controller.current();
    expect(next?.kind).toBe("card");
    expect(FIRST_LESSON?.items.map((i) => i.id)).toContain(next?.kind === "card" ? next.id : "");
    r.clock.ms += ANSWER_MS;
    expect(r.controller.answerCard("kraaks").result).toBe("wrong");
    const ref = r.events.find((e) => e.kind === "answer")?.ref ?? "";
    expect(r.controller.progress().cards[ref]?.reps).toBe(1);
  });
});

describe("session controller, a review after lesson 1", () => {
  it("answers cards until none is left and reaches the summary", () => {
    const r = rig(REVIEW, afterLessonOne());
    expect(r.controller.current()?.kind).toBe("card");
    play(r);
    expect(r.controller.isDone()).toBe(true);
    expect(r.events.some((e) => e.kind === "answer")).toBe(true);
    expect(r.events.every((e) => e.kind === "answer" || e.kind === "time")).toBe(true);
  });

  it("logs time slices that add up to the elapsed time, never zero", () => {
    const r = rig(REVIEW, afterLessonOne());
    play(r);
    const times = timeSlices(r.events);
    const total = times.reduce((a, b) => a + b, 0);
    expect(times.every((ms) => ms > 0)).toBe(true);
    expect(total).toBe(r.clock.ms - START);
    expect(total).toBeGreaterThan(0);
    const practiced = Object.values(r.controller.progress().days).reduce(
      (a, d) => a + d.practiceMs,
      0,
    );
    expect(practiced).toBe(total);
  });

  it("records the cards shown, the answers and their topic into the session", () => {
    const r = rig(REVIEW, afterLessonOne());
    play(r);
    const refs = r.events.flatMap((e) => (e.kind === "answer" ? [e.ref] : []));
    const session = r.controller.session();
    expect(session.seen).toEqual(new Set(refs));
    expect(session.answers).toBe(refs.length);
    expect(refs.length).toBeGreaterThan(session.seen.size);
    expect(session.lastTopic?.startsWith("t:")).toBe(true);
    expect(session.lessons).toEqual([]);
  });
});

describe("session controller, other behaviour", () => {
  it("starts a review when no kind is given and no lesson may start", () => {
    const all = CONTENT.units.flatMap((u) => u.lessons.map((l) => l.id));
    const done = replay(
      all.map((ref) => stamped({ kind: "lesson", ref, data: {} }, START - 3_600_000)),
      CONTENT,
    );
    expect(rig(undefined, done).controller.session().kind).toEqual(REVIEW);
  });

  it("starts a review when no kind is given and cards are due, before the next lesson", () => {
    const r = rig(undefined, afterLessonOne());
    expect(r.controller.session().kind).toEqual(REVIEW);
    expect(r.controller.current()?.kind).toBe("card");
  });

  it("records the lesson in the session", () => {
    const r = rig(LESSON);
    r.clock.ms += LESSON_MS;
    r.controller.completeLesson();
    expect(r.controller.session().lessons).toEqual([FIRST_LESSON?.id]);
  });

  it("logs the open slice when the learner quits early, and ignores calls after the end", () => {
    const r = rig(LESSON);
    r.clock.ms += 20_000;
    r.controller.end();
    expect(r.controller.isDone()).toBe(true);
    expect(timeSlices(r.events)).toEqual([20_000]);
    r.clock.ms += 5_000;
    r.controller.end();
    r.controller.next();
    expect(r.events).toHaveLength(1);
  });

  it("calls the feedback hook for each answer", () => {
    const r = rig(REVIEW, afterLessonOne());
    const seen: boolean[] = [];
    const c = createSessionController({
      content: CONTENT,
      progress: afterLessonOne(),
      kind: REVIEW,
      now: () => r.clock.ms,
      offsetMin: () => OFFSET_MIN,
      record: (input) => stamped(input, r.clock.ms),
      onFeedback: (f) => seen.push(f.isCorrect),
    });
    const card = c.current();
    if (card?.kind !== "card") throw new Error("expected a card");
    c.answerCard(rightAnswer(card));
    expect(seen).toEqual([true]);
  });

  it("plays notes 1, 2, 3 for three right answers, then the low D for a wrong one", () => {
    const r = rig(REVIEW, afterLessonOne());
    const kannel = createKannel({ isEnabled: () => true, createContext: silentAudio });
    const c = createSessionController({
      content: CONTENT,
      progress: afterLessonOne(),
      kind: REVIEW,
      now: () => r.clock.ms,
      offsetMin: () => OFFSET_MIN,
      record: (input) => stamped(input, r.clock.ms),
      kannel,
    });
    played.length = 0;
    for (const wrong of [false, false, false, true]) {
      const card = c.current();
      if (card?.kind !== "card") throw new Error("expected a card");
      r.clock.ms += ANSWER_MS;
      c.answerCard(wrong ? "kraaks" : rightAnswer(card));
      c.next();
    }
    expect(played).toEqual([SCALE[0], SCALE[1], SCALE[2], WRONG_NOTE]);
  });

  it("counts an answer's ms from markShown, not from the group's screen", () => {
    const r = rig(REVIEW, afterLessonOne());
    const card = r.controller.current();
    if (card?.kind !== "card") throw new Error("expected a card");
    r.clock.ms += 30_000;
    r.controller.markShown();
    r.clock.ms += 5_000;
    r.controller.answerCard(rightAnswer(card));
    const answer = r.events.find((e) => e.kind === "answer");
    expect(answer?.kind === "answer" ? answer.data.ms : -1).toBe(5_000);
  });

  it("throws when an action does not match the activity on screen", () => {
    expect(() => rig(LESSON).controller.answerCard("x")).toThrow("no card on screen");
  });
});

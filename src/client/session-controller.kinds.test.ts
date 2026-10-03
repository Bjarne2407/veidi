import { v7 as uuidv7 } from "uuid";
import { describe, expect, it } from "vitest";

import { createSessionController, type SessionController } from "@/client/session-controller";
import type { CardActivity } from "@/contracts/activity";
import { contentSchema } from "@/contracts/content";
import { eventSchema, type ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import type { SessionKind } from "@/domain/planner";
import { emptyState, replay } from "@/domain/reducer";
import { content as generated } from "@/generated/content";

// Plan 51: in a lesson and in a practice every answer is a normal answer event
// that moves the card's schedule, and the time counts for the day (plan 49).
const CONTENT = contentSchema.parse(generated);
const LESSON_ONE = CONTENT.units[0]!.lessons[0]!;
const LIVE = LESSON_ONE.items.filter((i) => !i.removed).map((i) => i.id);
const START = Date.UTC(2026, 0, 5, 10, 0, 0);
const OFFSET_MIN = 120;
const DAY_MS = 86_400_000;
const TODAY = dayKey(START, OFFSET_MIN);

interface Rig {
  controller: SessionController;
  events: ProgressEvent[];
  clock: { ms: number };
}

const stamped = (input: object, at: number): ProgressEvent =>
  eventSchema.parse({ ...input, id: uuidv7(), at, offsetMin: OFFSET_MIN });

function rig(kind: SessionKind, progress: ProgressState): Rig {
  const clock = { ms: START };
  const events: ProgressEvent[] = [];
  const controller = createSessionController({
    content: CONTENT,
    progress,
    kind,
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
  const item = LESSON_ONE.items.find((i) => i.id === activity.id);
  if (!item) throw new Error(`not lesson 1's card: ${activity.id}`);
  return activity.mode === "cloze" && item.cloze ? item.cloze : item.et;
}

// Answers the card right and checks that the answer moved its schedule.
function answerRight({ controller, clock }: Rig, activity: CardActivity): void {
  const before = controller.progress().cards[activity.id];
  if (!before) throw new Error(`no card for ${activity.id}`);
  controller.answerCard(rightAnswer(activity));
  const after = controller.progress().cards[activity.id];
  expect(after?.reps).toBe(before.reps + 1);
  expect(after?.lastReviewAtMs).toBe(clock.ms);
  expect(after?.dueAtMs).not.toBe(before.dueAtMs);
  clock.ms += 2_000;
  controller.next();
}

// Plays the session to its end, every card right.
function play(r: Rig): void {
  for (let n = 0; n < 200 && !r.controller.isDone(); n++) {
    const activity = r.controller.current();
    r.clock.ms += 8_000;
    if (activity?.kind === "lesson") r.controller.completeLesson();
    else if (activity?.kind === "sound") r.controller.completeSound();
    else if (activity?.kind === "card") answerRight(r, activity);
    else throw new Error(`unexpected ${String(activity?.kind)}`);
  }
}

const answers = (events: readonly ProgressEvent[]) =>
  events.flatMap((e) => (e.kind === "answer" ? [e] : []));

const timeMs = (events: readonly ProgressEvent[]) =>
  events.reduce((sum, e) => (e.kind === "time" ? sum + e.data.ms : sum), 0);

// Lesson 1 learned weeks ago: its cards are reviews with different review
// counts, so the modes modeFor gives differ, none of them due.
function lessonOneLearned(): ProgressState {
  const intro = stamped({ kind: "lesson", ref: LESSON_ONE.id, data: {} }, START - 30 * DAY_MS);
  const state = replay([intro], CONTENT);
  const cards = Object.fromEntries(
    Object.entries(state.cards).map(([id, card], n) => [
      id,
      {
        ...card,
        state: "review" as const,
        step: null,
        stabilityDays: 10,
        difficulty: 5,
        dueAtMs: START + 5 * DAY_MS,
        lastReviewAtMs: START - 5 * DAY_MS,
        reps: 3 + n,
        inputMode: "typing" as const,
      },
    ]),
  );
  return { ...state, cards };
}

describe("a lesson session in the controller", () => {
  const r = rig({ kind: "lesson" }, emptyState());
  play(r);

  it("stores each answer as an answer event that moved the card's schedule", () => {
    const given = answers(r.events);
    expect(given.length).toBeGreaterThanOrEqual(2 * LIVE.length);
    expect(given.every((e) => LIVE.includes(e.ref))).toBe(true);
  });

  it("counts its time slices for the day's practice time", () => {
    expect(timeMs(r.events)).toBeGreaterThan(0);
    expect(r.controller.progress().days[TODAY]?.practiceMs).toBe(timeMs(r.events));
  });
});

describe("a practice session in the controller", () => {
  const start = lessonOneLearned();
  const r = rig({ kind: "practice", lessonId: LESSON_ONE.id }, start);
  play(r);
  const given = answers(r.events);

  it("holds exactly the lesson's cards, once each, then ends", () => {
    expect(r.controller.isDone()).toBe(true);
    expect(given.map((e) => e.ref).toSorted()).toEqual(LIVE.toSorted());
  });

  it("is not sorted by mode", () => {
    const modes = given.map((e) => e.data.mode);
    const kinds = new Set(modes).size;
    const switches = modes.filter((m, n) => n > 0 && m !== modes[n - 1]).length;
    expect(kinds).toBeGreaterThan(1);
    expect(switches).toBeGreaterThan(kinds - 1);
  });

  it("stores each answer as an answer event that moved the card's schedule", () => {
    expect(given.every((e) => e.data.result === "ok")).toBe(true);
    for (const e of given) expect(r.controller.progress().cards[e.ref]?.lastReviewAtMs).toBe(e.at);
  });

  it("counts its time slices for the day's practice time", () => {
    const before = start.days[TODAY]?.practiceMs ?? 0;
    expect(timeMs(r.events)).toBeGreaterThan(0);
    expect(r.controller.progress().days[TODAY]?.practiceMs).toBe(before + timeMs(r.events));
  });
});

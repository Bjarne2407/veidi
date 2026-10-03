import { v7 as uuidv7 } from "uuid";
import { describe, expect, it } from "vitest";

import { createSessionController, type SessionController } from "@/client/session-controller";
import type { CardActivity } from "@/contracts/activity";
import { contentSchema } from "@/contracts/content";
import { eventSchema, type ProgressEvent } from "@/contracts/events";
import type { SessionKind } from "@/domain/planner";
import { emptyState, replay } from "@/domain/reducer";
import { content as generated } from "@/generated/content";

// Time slices are capped by the kind of activity they close (decision P5,
// 2026-10-02): an idle tab must not count as practice.
const CONTENT = contentSchema.parse(generated);
const START = Date.UTC(2026, 0, 5, 10, 0, 0);
const MIN = 60_000;

interface Rig {
  controller: SessionController;
  events: ProgressEvent[];
  clock: { ms: number };
}

const stamped = (input: object, at: number): ProgressEvent =>
  eventSchema.parse({ ...input, id: uuidv7(), at, offsetMin: 120 });

// Progress with every lesson of the first unit introduced an hour before.
function introduced(lessons: number) {
  const ids = CONTENT.units[0]?.lessons.slice(0, lessons).map((l) => l.id) ?? [];
  return replay(
    ids.map((ref) => stamped({ kind: "lesson", ref, data: {} }, START - 3_600_000)),
    CONTENT,
  );
}

function rig(
  progress = emptyState(),
  kind: SessionKind = { kind: "lesson" },
  startMs = START,
): Rig {
  const clock = { ms: startMs };
  const events: ProgressEvent[] = [];
  const controller = createSessionController({
    content: CONTENT,
    progress,
    kind,
    now: () => clock.ms,
    offsetMin: () => 120,
    record: (input) => {
      const event = stamped(input, clock.ms);
      events.push(event);
      return event;
    },
  });
  return { controller, events, clock };
}

const slices = (r: Rig): number[] =>
  r.events.flatMap((e) => (e.kind === "time" ? [e.data.ms] : []));

function onCard(): Rig {
  const r = rig(introduced(1), { kind: "review" });
  if (r.controller.current()?.kind !== "card") throw new Error("expected a card");
  return r;
}

function rightAnswer(card: CardActivity): string {
  for (const unit of CONTENT.units) {
    for (const lesson of unit.lessons) {
      const item = lesson.items.find((i) => i.id === card.id);
      if (item) return card.mode === "cloze" && item.cloze ? item.cloze : item.et;
    }
  }
  throw new Error("unknown item");
}

function answer(r: Rig, right = false): void {
  const card = r.controller.current();
  if (card?.kind !== "card") throw new Error("expected a card");
  r.controller.answerCard(right ? rightAnswer(card) : "kraaks");
  r.controller.next();
}

// Answers cards until the activity on screen is no longer one.
function answerDueCards(r: Rig): void {
  for (let i = 0; i < 500 && r.controller.current()?.kind === "card"; i++) {
    r.clock.ms += 8_000;
    answer(r, true);
  }
}

// A rig standing on a sound drill (a lesson session right after lesson 2's
// intro, lesson 1 done the day before so lesson 2 is the day's first and skips
// the load check; lesson 1 has no sound) or on the first unit's dialogue (a
// review with all its lessons introduced), with no events yet.
function onKind(kind: "sound" | "dialogue"): Rig {
  let r =
    kind === "sound"
      ? rig(introduced(1), { kind: "lesson" }, START + 24 * 60 * MIN)
      : rig(introduced(CONTENT.units[0]?.lessons.length ?? 0), { kind: "review" });
  if (kind === "sound") r.controller.completeLesson();
  // The dialogue comes once the due cards are answered, a review batch at a time.
  for (let n = 0; n < 10 && kind === "dialogue"; n++) {
    answerDueCards(r);
    if (r.controller.current()) break;
    r = rig(r.controller.progress(), { kind: "review" }, r.clock.ms);
  }
  if (r.controller.current()?.kind !== kind) throw new Error(`expected a ${kind}`);
  r.events.length = 0;
  return r;
}

function finish(r: Rig): void {
  const a = r.controller.current();
  if (a?.kind === "sound") r.controller.completeSound();
  else if (a?.kind === "dialogue") r.controller.completeDialogue(a.dialogue.questions.length);
  else throw new Error("expected a sound or a dialogue");
}

describe("session controller, idle cap", () => {
  it("caps a card answered after 24 minutes at 60 seconds", () => {
    const r = onCard();
    r.clock.ms += 24 * MIN;
    answer(r);
    expect(slices(r)).toEqual([60_000]);
  });

  it("caps a lesson intro left open for 11 minutes at 180 seconds", () => {
    const r = rig();
    r.clock.ms += 11 * MIN;
    r.controller.completeLesson();
    expect(slices(r)).toEqual([180_000]);
  });

  it("caps a card slice that held a group's screen at 180 seconds", () => {
    const r = onCard();
    r.clock.ms += 24 * MIN;
    r.controller.markShown();
    r.clock.ms += 5 * MIN;
    answer(r);
    expect(slices(r)).toEqual([180_000]);
  });

  it("goes back to the card cap on the slice after a group's screen", () => {
    const r = onCard();
    r.controller.markShown();
    r.clock.ms += 20_000;
    answer(r);
    r.clock.ms += 24 * MIN;
    answer(r);
    expect(slices(r)).toEqual([20_000, 60_000]);
  });

  it("logs a 20 second card as 20 seconds", () => {
    const r = onCard();
    r.clock.ms += 20_000;
    answer(r);
    expect(slices(r)).toEqual([20_000]);
  });

  it("caps end() after an idle hour at the cap of the open activity", () => {
    const card = onCard();
    card.clock.ms += 60 * MIN;
    card.controller.end();
    expect(slices(card)).toEqual([60_000]);
    const lesson = rig();
    lesson.clock.ms += 60 * MIN;
    lesson.controller.end();
    expect(slices(lesson)).toEqual([180_000]);
  });

  it("drops the idle time instead of carrying it into the next slice", () => {
    const r = rig();
    r.clock.ms += 11 * MIN;
    r.controller.completeLesson();
    r.clock.ms += 20_000;
    r.controller.end();
    expect(slices(r)).toEqual([180_000, 20_000]);
  });

  it.each(["sound", "dialogue"] as const)("caps a %s left open past 3 minutes", (kind) => {
    const r = onKind(kind);
    r.clock.ms += 10 * MIN;
    finish(r);
    expect(slices(r)).toEqual([180_000]);
  });

  it.each(["sound", "dialogue"] as const)("keeps a 2 minute %s as 120 seconds", (kind) => {
    const r = onKind(kind);
    r.clock.ms += 2 * MIN;
    finish(r);
    expect(slices(r)).toEqual([120_000]);
  });
});

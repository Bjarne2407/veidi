// Plan 59: "I don't know" is an ordinary wrong answer; "Can't listen now" turns listening off,
// logs nothing for the skipped exercise and the session goes on without listening.
import { describe, expect, it, vi } from "vitest";

import { createSessionController, type SessionController } from "@/client/session-controller";
import type { CardActivity } from "@/contracts/activity";
import { eventSchema, type ProgressEvent } from "@/contracts/events";
import { UNIT_TEST_SIZE } from "@/contracts/progress";
import {
  card as cardState,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { nextId } from "@/domain/__fixtures__/reducer-content";
import { itemsOf, TEST_CONTENT } from "@/domain/__fixtures__/unit-test-content";
import { unitsDone } from "@/domain/__fixtures__/unit-test-progress";
import type { SessionKind } from "@/domain/planner";
import { emptyState } from "@/domain/reducer";

const ITEMS = new Map([1, 2].flatMap(itemsOf).map((item) => [item.id, item]));
const GATE: SessionKind = { kind: "test", unit: 1, mode: "gate" };
const OUT: SessionKind = { kind: "test", unit: 2, mode: "out" };

function rig(kind: SessionKind, progress = unitsDone([1]), listening = true) {
  const clock = { ms: NOW };
  const events: ProgressEvent[] = [];
  const onListeningOff = vi.fn();
  const controller = createSessionController({
    content: TEST_CONTENT,
    progress,
    kind,
    listening,
    onListeningOff,
    now: () => clock.ms,
    offsetMin: () => OFFSET,
    record: (input) => {
      const event = eventSchema.parse({ ...input, id: nextId(), at: clock.ms, offsetMin: OFFSET });
      events.push(event);
      return event;
    },
  });
  return { controller, events, clock, onListeningOff };
}

function card(controller: SessionController): CardActivity {
  const activity = controller.current();
  if (activity?.kind !== "card") throw new Error("no card on screen");
  return activity;
}

function rightAnswer(activity: CardActivity): string {
  const item = ITEMS.get(activity.id);
  if (!item) throw new Error("unknown item");
  return activity.mode === "cloze" && item.cloze ? item.cloze : item.et;
}

// Answers right until a dictation question is on screen.
function untilDictation(r: ReturnType<typeof rig>): CardActivity {
  while (card(r.controller).mode !== "dictate") {
    r.controller.answerCard(rightAnswer(card(r.controller)));
    r.controller.next();
  }
  return card(r.controller);
}

const answers = (events: readonly ProgressEvent[]) => events.filter((e) => e.kind === "answer");

describe("I don't know", () => {
  it("logs one wrong answer with rating 1, the time taken and no answer", () => {
    const r = rig(GATE);
    const first = card(r.controller);
    r.clock.ms += 4_000;
    const outcome = r.controller.dontKnow();
    expect(outcome).toMatchObject({ result: "wrong", rating: 1, ms: 4_000 });
    const logged = answers(r.events);
    expect(logged).toHaveLength(1);
    expect(logged[0]).toMatchObject({
      ref: first.id,
      data: { mode: first.mode, result: "wrong", rating: 1, ms: 4_000 },
    });
    expect(logged[0]?.data).not.toHaveProperty("answer");
  });

  it("leaves the card as a wrong answer does", () => {
    const dont = rig(GATE);
    const wrong = rig(GATE);
    const id = card(dont.controller).id;
    dont.clock.ms += 4_000;
    wrong.clock.ms += 4_000;
    dont.controller.dontKnow();
    wrong.controller.answerCard("nope");
    // The typed text is the one difference: "I don't know" has none to keep.
    expect(dont.controller.progress().cards[id]).toEqual({
      ...wrong.controller.progress().cards[id],
      lastWrongAnswers: [],
    });
  });

  it("counts as missed in a unit test, and logs the test after the 20th", () => {
    const r = rig(GATE);
    const first = card(r.controller);
    r.controller.dontKnow();
    r.controller.next();
    while (!r.controller.isDone()) {
      r.controller.answerCard(rightAnswer(card(r.controller)));
      r.controller.next();
    }
    const test = r.events.find((e) => e.kind === "test");
    expect(test?.data).toMatchObject({ missed: [first.id], almost: [] });
  });

  it("records no answer in a test-out, which counts it as missed", () => {
    const r = rig(OUT, emptyState());
    const first = card(r.controller);
    r.controller.dontKnow();
    r.controller.next();
    while (!r.controller.isDone()) {
      r.controller.answerCard(rightAnswer(card(r.controller)));
      r.controller.next();
    }
    expect(answers(r.events)).toEqual([]);
    expect(r.events.find((e) => e.kind === "test")?.data).toMatchObject({ missed: [first.id] });
  });
});

describe("Can't listen now", () => {
  it("logs nothing, turns listening off and tells the caller once", () => {
    const r = rig(GATE);
    untilDictation(r);
    const before = r.events.length;
    r.controller.cantListen();
    expect(r.events).toHaveLength(before);
    expect(r.controller.session().listening).toBe(false);
    expect(r.onListeningOff).toHaveBeenCalledTimes(1);
  });

  it("keeps the test at 20 and asks the skipped question again as a typed one", () => {
    const r = rig(GATE);
    const skipped = untilDictation(r);
    r.controller.cantListen();
    r.clock.ms += 1_000;
    r.controller.next();
    const again = card(r.controller);
    expect(again.id).toBe(skipped.id);
    expect(["cloze", "produce"]).toContain(again.mode);
    const modes: string[] = [];
    while (!r.controller.isDone()) {
      modes.push(card(r.controller).mode);
      r.controller.answerCard(rightAnswer(card(r.controller)));
      r.controller.next();
    }
    expect(modes).not.toContain("dictate");
    expect(answers(r.events).filter((e) => e.ref === skipped.id)).toHaveLength(1);
    const test = r.events.find((e) => e.kind === "test");
    const asked = test?.kind === "test" ? test.data.asked : [];
    expect(asked).toHaveLength(UNIT_TEST_SIZE);
    expect(asked).toContain(skipped.id);
  });
});

describe("a session that starts with listening off", () => {
  it("asks no dictation question in a test", () => {
    const r = rig(GATE, unitsDone([1]), false);
    expect(r.controller.session().listening).toBe(false);
    let asked = 0;
    while (!r.controller.isDone()) {
      expect(card(r.controller).mode).not.toBe("dictate");
      r.controller.answerCard(rightAnswer(card(r.controller)));
      r.controller.next();
      asked += 1;
    }
    expect(asked).toBe(UNIT_TEST_SIZE);
  });
});

describe("Can't listen now in a review", () => {
  const items = new Map(
    PLANNER_CONTENT.units.flatMap((u) => u.lessons.flatMap((l) => l.items)).map((i) => [i.id, i]),
  );
  const due = progress({
    lessons: { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-22" },
    cards: Object.fromEntries(
      [...UNIT1_ITEMS, "u02-vesi"].map((id, n) => [
        id,
        cardState({ reps: 1 + n, dueAtMs: NOW - 1 }),
      ]),
    ),
  });

  it("leaves the card due and plans no listening for the rest of the session", () => {
    const clock = { ms: NOW };
    const events: ProgressEvent[] = [];
    const controller = createSessionController({
      content: PLANNER_CONTENT,
      progress: due,
      kind: { kind: "review" },
      now: () => clock.ms,
      offsetMin: () => OFFSET,
      record: (input) => {
        const event = eventSchema.parse({
          ...input,
          id: nextId(),
          at: clock.ms,
          offsetMin: OFFSET,
        });
        events.push(event);
        return event;
      },
    });
    const answer = (a: CardActivity) => items.get(a.id)?.et ?? "";
    while (card(controller).mode !== "dictate") {
      controller.answerCard(answer(card(controller)));
      controller.next();
    }
    const skipped = card(controller);
    const before = {
      answers: answers(events).length,
      state: controller.progress().cards[skipped.id],
    };
    controller.cantListen();
    controller.next();
    expect(answers(events)).toHaveLength(before.answers);
    expect(controller.progress().cards[skipped.id]).toEqual(before.state);
    for (let n = 0; n < 60 && !controller.isDone(); n++) {
      const activity = controller.current();
      expect(activity?.kind).toBe("card");
      expect(card(controller).mode).not.toBe("dictate");
      controller.answerCard(answer(card(controller)));
      controller.next();
    }
  });
});

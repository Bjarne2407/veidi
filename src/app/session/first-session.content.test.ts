import { v7 as uuidv7 } from "uuid";
import { describe, expect, it } from "vitest";

import { createSessionController } from "@/client/session-controller";
import type { Activity } from "@/contracts/activity";
import { eventSchema, type ProgressEvent } from "@/contracts/events";
import { emptyState } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";

const START = Date.UTC(2026, 0, 5, 10, 0, 0);
const OFFSET_MIN = 120;
const MAX_STEPS = 500;

function rightAnswer(activity: Extract<Activity, { kind: "card" }>): string {
  for (const unit of CONTENT.units) {
    for (const lesson of unit.lessons) {
      const item = lesson.items.find((i) => i.id === activity.id);
      if (item) return activity.mode === "cloze" && item.cloze ? item.cloze : item.et;
    }
  }
  throw new Error(`unknown item ${activity.id}`);
}

// A fresh learner's first session on the real content, every card answered right.
function firstSession(): { activities: Activity[]; ended: boolean } {
  const clock = { ms: START };
  const controller = createSessionController({
    content: CONTENT,
    progress: emptyState(),
    kind: { kind: "lesson" },
    now: () => clock.ms,
    offsetMin: () => OFFSET_MIN,
    record: (input): ProgressEvent =>
      eventSchema.parse({ ...input, id: uuidv7(), at: clock.ms, offsetMin: OFFSET_MIN }),
  });
  const activities: Activity[] = [];
  for (let n = 0; n < MAX_STEPS && !controller.isDone(); n++) {
    const activity = controller.current();
    if (!activity) break;
    activities.push(activity);
    clock.ms += 8_000;
    if (activity.kind === "lesson") controller.completeLesson();
    else if (activity.kind === "card") {
      controller.answerCard(rightAnswer(activity));
      controller.next();
    } else if (activity.kind === "sound") controller.completeSound();
    else controller.completeDialogue(activity.dialogue.questions.length);
  }
  return { activities, ended: controller.isDone() };
}

describe("a fresh learner's first session on the real content", () => {
  const { activities, ended } = firstSession();

  it("runs to its end", () => {
    expect(ended).toBe(true);
  });

  it("opens with lesson 1 and its phrase cards", () => {
    expect(activities[0]).toMatchObject({ kind: "lesson" });
    expect(activities.some((a) => a.kind === "card")).toBe(true);
  });

  it("has no sound card and no sound drill", () => {
    expect(activities.filter((a) => a.kind === "sound")).toEqual([]);
  });
});

// UX11, plan 59: with listening off nothing needing sound is planned: no
// dictation, sound drill or dialogue. The unit test keeps its 20 questions.
import { describe, expect, it } from "vitest";

import { UNIT_TEST_SIZE } from "@/contracts/progress";
import {
  card,
  NOW,
  OFFSET,
  PLANNER_CONTENT,
  progress,
  UNIT1_ITEMS,
} from "@/domain/__fixtures__/planner-content";
import { TEST_CONTENT } from "@/domain/__fixtures__/unit-test-content";
import { unitsDone } from "@/domain/__fixtures__/unit-test-progress";
import { modeFor, newSession, planNext, type Session } from "@/domain/planner";
import { unitTest } from "@/domain/unit-test";

const items = PLANNER_CONTENT.units.flatMap((u) => u.lessons.flatMap((l) => l.items));
const GAP = items.find((i) => i.id === "u02-vesi")!;
const NO_GAP = items.find((i) => i.id === "u01-w0")!;
const FINISHED = { "u01-1": "2026-09-20", "u01-2": "2026-09-21", "u02-1": "2026-09-22" };
const off = { listening: false };

// 300 review cards over a spread of ids and review counts.
const spread = (item: typeof GAP) =>
  Array.from({ length: 300 }, (_, k) => ({
    id: `u${k % 9}-c${k}`,
    item,
    card: card({ reps: 1 + (k % 20) }),
  }));

describe("newSession", () => {
  it("listens unless told not to", () => {
    expect(newSession(NOW, { kind: "review" }).listening).toBe(true);
    expect(newSession(NOW, { kind: "review" }, off).listening).toBe(false);
  });
});

describe("modeFor without listening", () => {
  it("never gives dictation, and gives the gap or else the whole phrase in its place", () => {
    for (const item of [GAP, NO_GAP]) {
      for (const e of spread(item)) {
        const on = modeFor(e);
        const mode = modeFor(e, false);
        expect(mode).not.toBe("dictate");
        expect(mode).toBe(on === "dictate" ? (item.cloze ? "cloze" : "produce") : on);
      }
    }
  });

  it("does turn up dictation with listening on, so the check above has teeth", () => {
    expect(spread(GAP).some((e) => modeFor(e, true) === "dictate")).toBe(true);
  });

  it("leaves tiles and learning cards as they are", () => {
    expect(modeFor({ id: "a", item: GAP, card: card({ inputMode: "tiles" }) }, false)).toBe(
      "tiles",
    );
    expect(modeFor({ id: "a", item: GAP, card: card({ state: "learning" }) }, false)).toBe("cloze");
  });
});

describe("planNext without listening", () => {
  it("plans no dictation for due reviews over many review counts", () => {
    for (let reps = 1; reps <= 40; reps++) {
      const state = progress({
        lessons: FINISHED,
        cards: { "u02-vesi": card({ reps, dueAtMs: NOW - 1 }) },
      });
      for (const listening of [true, false]) {
        const session = newSession(NOW, { kind: "review" }, { listening });
        const { activity } = planNext(PLANNER_CONTENT, state, session, NOW, OFFSET);
        expect(activity).toMatchObject({ kind: "card", id: "u02-vesi" });
        if (!listening) expect(activity).not.toMatchObject({ mode: "dictate" });
      }
    }
  });

  it("plans a practice session without dictation", () => {
    const cards = Object.fromEntries(UNIT1_ITEMS.map((id) => [id, card()]));
    const state = progress({ lessons: { "u01-1": "2026-09-20" }, cards });
    for (const reps of [1, 2, 3, 4, 5, 6, 7, 8]) {
      const reviewed = { ...state, cards: { "u01-w0": card({ reps }) } };
      let session: Session = newSession(NOW, { kind: "practice", lessonId: "u01-1" }, off);
      const modes = [];
      for (let n = 0; n < 12; n++) {
        const plan = planNext(PLANNER_CONTENT, reviewed, session, NOW, OFFSET);
        if (plan.activity?.kind !== "card") break;
        modes.push(plan.activity.mode);
        session = { ...plan.session, seen: new Set(plan.session.seen).add(plan.activity.id) };
      }
      expect(modes).not.toContain("dictate");
    }
  });

  it("skips the sound drill after a lesson's sound note", () => {
    const fresh = card({ state: "learning", step: 0, dueAtMs: NOW, reps: 0 });
    const state = progress({
      lessons: { "u01-1": "2026-09-30" },
      cards: Object.fromEntries(UNIT1_ITEMS.slice(0, 5).map((id) => [id, fresh])),
    });
    const lesson = { ...newSession(NOW, { kind: "lesson" }), lessons: ["u01-1"] };
    expect(planNext(PLANNER_CONTENT, state, lesson, NOW, OFFSET).activity?.kind).toBe("sound");
    const quiet = planNext(PLANNER_CONTENT, state, { ...lesson, ...off }, NOW, OFFSET);
    expect(quiet.activity).toMatchObject({ kind: "card", id: "u01-w0" });
  });

  it("plans no dialogue, however many leftovers are asked", () => {
    const state = progress({ lessons: FINISHED });
    const review = newSession(NOW, { kind: "review" }, off);
    expect(planNext(PLANNER_CONTENT, state, review, NOW, OFFSET).activity).toBeNull();
    const withCard = {
      ...state,
      cards: { "u01-w0": card({ lastReviewAtMs: NOW - 9 * 86_400_000 }) },
    };
    expect(planNext(PLANNER_CONTENT, withCard, review, NOW, OFFSET).activity?.kind).toBe("card");
  });

  it("plans no sound drill on a 6th extra round", () => {
    const state = progress({
      lessons: FINISHED,
      dialogues: { "u01-dialogue": { day: "2026-09-25", score: 1, of: 1 } },
      cards: { "u01-w0": card({ lastReviewAtMs: NOW - 9 * 86_400_000 }) },
    });
    const at5 = { ...newSession(NOW, { kind: "review" }), extraCount: 5 };
    expect(planNext(PLANNER_CONTENT, state, at5, NOW, OFFSET).activity?.kind).toBe("sound");
    const quiet = planNext(PLANNER_CONTENT, state, { ...at5, ...off }, NOW, OFFSET);
    expect(quiet.activity?.kind).toBe("card");
  });
});

describe("a test session without listening", () => {
  const kind = { kind: "test", unit: 1, mode: "gate" } as const;
  const sample = unitTest(TEST_CONTENT, unitsDone([]), 1, NOW, OFFSET);

  function run(session: Session, flipAfter = Infinity) {
    const progress = unitsDone([1]);
    const modes: string[] = [];
    for (let n = 0; n < 30; n++) {
      const plan = planNext(TEST_CONTENT, progress, session, NOW, OFFSET);
      if (plan.activity?.kind !== "card") break;
      modes.push(plan.activity.mode);
      session = { ...plan.session, seen: new Set(plan.session.seen).add(plan.activity.id) };
      if (n + 1 === flipAfter) session = { ...session, listening: false };
    }
    return modes;
  }

  it("has dictation in its sample to begin with", () => {
    expect(sample.some((q) => q.mode === "dictate")).toBe(true);
  });

  it("keeps 20 questions, none dictation, the others as sampled", () => {
    const modes = run(newSession(NOW, kind, off));
    expect(modes).toHaveLength(UNIT_TEST_SIZE);
    expect(modes).not.toContain("dictate");
    sample.forEach((q, n) => {
      if (q.mode !== "dictate") expect(modes[n]).toBe(q.mode);
    });
  });

  it("maps dictation to the gap if the item has one, else the whole phrase", () => {
    const items = TEST_CONTENT.units.flatMap((u) => u.lessons.flatMap((l) => l.items));
    const modes = run(newSession(NOW, kind, off));
    sample.forEach((q, n) => {
      if (q.mode === "dictate") {
        expect(modes[n]).toBe(items.find((i) => i.id === q.id)?.cloze ? "cloze" : "produce");
      }
    });
  });

  it("applies to the questions still ahead when listening is turned off midway", () => {
    const modes = run(newSession(NOW, kind), 8);
    expect(modes).toHaveLength(UNIT_TEST_SIZE);
    expect(modes.slice(0, 8)).toEqual(sample.slice(0, 8).map((q) => q.mode));
    expect(modes.slice(8)).not.toContain("dictate");
  });

  it("is the same as before with listening on", () => {
    expect(run(newSession(NOW, kind))).toEqual(sample.map((q) => q.mode));
  });
});

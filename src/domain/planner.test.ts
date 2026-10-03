import { describe, expect, it } from "vitest";

import { NOW } from "@/domain/__fixtures__/planner-content";
import { newSession } from "@/domain/planner";

describe("newSession", () => {
  it("starts at the given time, of the given kind, with nothing seen or done", () => {
    const session = newSession(NOW, { kind: "review" });
    expect(session.startMs).toBe(NOW);
    expect(session.kind).toEqual({ kind: "review" });
    expect([...session.seen]).toEqual([]);
    expect(session.answers).toBe(0);
    expect(session.lastTopic).toBeNull();
    expect(session.dueAtStart).toBeNull();
    expect(session.extraCount).toBe(0);
    expect([...session.soundDone]).toEqual([]);
    expect([...session.dialoguesDone]).toEqual([]);
    expect(session.lessons).toEqual([]);
  });

  it("has no time budget", () => {
    expect(newSession(NOW, { kind: "lesson" })).not.toHaveProperty("budgetMs");
  });

  it("needs a kind", () => {
    // @ts-expect-error: a session has no default kind.
    expect(newSession(NOW).kind).toBeUndefined();
  });

  it("returns fresh sets each time", () => {
    const a = newSession(NOW, { kind: "lesson" });
    const b = newSession(NOW, { kind: "lesson" });
    expect(a.seen).not.toBe(b.seen);
    expect(a.soundDone).not.toBe(b.soundDone);
    expect(a.dialoguesDone).not.toBe(b.dialoguesDone);
  });
});

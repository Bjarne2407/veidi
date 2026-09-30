import { describe, expect, it } from "vitest";

import { SESSION_MINUTES } from "@/contracts/api";
import { NOW } from "@/domain/__fixtures__/planner-content";
import { newSession } from "@/domain/planner";

describe("newSession", () => {
  it.each(SESSION_MINUTES)("gives a %i minute session its budget in ms", (minutes) => {
    expect(newSession(NOW, minutes).budgetMs).toBe(minutes * 60_000);
  });

  it("gives an open session an unlimited budget", () => {
    expect(newSession(NOW, null).budgetMs).toBe(Infinity);
  });

  it("starts at the given time with nothing seen or done", () => {
    const session = newSession(NOW, 10);
    expect(session.startMs).toBe(NOW);
    expect([...session.seen]).toEqual([]);
    expect(session.lastTopic).toBeNull();
    expect(session.extraCount).toBe(0);
    expect([...session.soundDone]).toEqual([]);
    expect([...session.dialoguesDone]).toEqual([]);
    expect(session.lessons).toEqual([]);
  });

  it("returns fresh sets each time", () => {
    const a = newSession(NOW, 5);
    const b = newSession(NOW, 5);
    expect(a.seen).not.toBe(b.seen);
    expect(a.soundDone).not.toBe(b.soundDone);
    expect(a.dialoguesDone).not.toBe(b.dialoguesDone);
  });
});

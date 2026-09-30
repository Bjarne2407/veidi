import { describe, expect, it } from "vitest";

import type { ProgressEvent } from "@/contracts/events";
import { newSession } from "@/domain/planner";

import { OPEN_SESSION_CARDS, sessionProgress } from "./session-progress";

const START = 1_000_000;
const MINUTE = 60_000;
const answer = { kind: "answer" } as ProgressEvent;

describe("session progress", () => {
  it("is the share of the budget spent", () => {
    expect(sessionProgress(newSession(START, 5), [], START + 2 * MINUTE)).toBeCloseTo(0.4);
  });

  it("stays between 0 and 1", () => {
    const session = newSession(START, 5);
    expect(sessionProgress(session, [], START - MINUTE)).toBe(0);
    expect(sessionProgress(session, [], START + 9 * MINUTE)).toBe(1);
  });

  it("counts answered cards for an open session and ignores other events", () => {
    const session = newSession(START, null);
    const events = [answer, answer, { kind: "time" } as ProgressEvent];
    expect(sessionProgress(session, events, START + 99 * MINUTE)).toBeCloseTo(
      2 / OPEN_SESSION_CARDS,
    );
  });
});

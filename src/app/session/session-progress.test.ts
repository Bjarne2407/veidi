import { describe, expect, it } from "vitest";

import type { ProgressEvent } from "@/contracts/events";
import { newSession } from "@/domain/planner";

import { OPEN_SESSION_CARDS, sessionProgress } from "./session-progress";

const START = 1_000_000;
const MINUTE = 60_000;
const answer = { kind: "answer" } as ProgressEvent;

describe("session progress", () => {
  it("counts answered cards and ignores other events and the clock", () => {
    const session = newSession(START, { kind: "review" });
    const events = [answer, answer, { kind: "time" } as ProgressEvent];
    expect(sessionProgress(session, events, START + 99 * MINUTE)).toBeCloseTo(
      2 / OPEN_SESSION_CARDS,
    );
  });

  it("stays between 0 and 1", () => {
    const session = newSession(START, { kind: "review" });
    expect(sessionProgress(session, [], START)).toBe(0);
    const many = Array.from({ length: OPEN_SESSION_CARDS + 5 }, () => answer);
    expect(sessionProgress(session, many, START)).toBe(1);
  });
});

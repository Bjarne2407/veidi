import { describe, expect, it } from "vitest";

import type { ProgressState } from "@/contracts/progress";
import { emptyState } from "@/domain/reducer";

import { firstDay, isGateDue } from "./save-gate";

const DAY = { practiceMs: 0, reviews: 0, correct: 0, fresh: 0 };
const at = (iso: string) => Date.parse(iso);
const withDays = (...keys: string[]): ProgressState => ({
  ...emptyState(),
  days: Object.fromEntries(keys.map((k) => [k, DAY])),
});

describe("isGateDue", () => {
  it("is not due before any event", () => {
    expect(isGateDue(emptyState(), at("2026-05-10T12:00:00Z"), 0)).toBe(false);
  });

  it("is not due on the day of the first event", () => {
    expect(isGateDue(withDays("2026-05-10"), at("2026-05-10T20:00:00Z"), 0)).toBe(false);
  });

  it("is due the day after the first event", () => {
    expect(isGateDue(withDays("2026-05-09"), at("2026-05-10T12:00:00Z"), 0)).toBe(true);
  });

  it("rolls over at 04:00, not midnight", () => {
    const state = withDays("2026-05-09");
    expect(isGateDue(state, at("2026-05-10T03:59:00Z"), 0)).toBe(false);
    expect(isGateDue(state, at("2026-05-10T04:00:00Z"), 0)).toBe(true);
  });

  it("reads today at the given offset", () => {
    // 02:30 UTC is 04:30 at +120, so already the next day there.
    expect(isGateDue(withDays("2026-05-09"), at("2026-05-10T02:30:00Z"), 120)).toBe(true);
  });

  it("counts a lesson-only day as the first day", () => {
    const state: ProgressState = { ...emptyState(), lessons: { "u1-l1": "2026-05-08" } };
    expect(isGateDue(state, at("2026-05-10T12:00:00Z"), 0)).toBe(true);
  });
});

describe("firstDay", () => {
  it("is the smallest key across days and lessons", () => {
    const state: ProgressState = {
      ...withDays("2026-05-09", "2026-05-11"),
      lessons: { "u1-l1": "2026-05-10" },
    };
    expect(firstDay(state)).toBe("2026-05-09");
  });
});

import { describe, expect, it } from "vitest";

import { eventSchema, type ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { emptyState, replay } from "@/domain/reducer";

import { CONTENT } from "../_learner/content";
import { progressView } from "./progress-view";

// Wednesday 2026-09-30, 12:00 UTC, device at UTC. Its week starts Monday 28 Sep.
const NOW = Date.UTC(2026, 8, 30, 12, 0, 0);
const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const FIRST = CONTENT.units[0]?.lessons[0];

function event(input: object, at: number, n: number): ProgressEvent {
  return eventSchema.parse({
    ...input,
    id: `019a0000-0000-7000-8000-${String(n).padStart(12, "0")}`,
    at,
    offsetMin: 0,
  });
}

// Practice of the given minutes on each of the given days ago.
function practice(daysAgo: number[], minutes = 5): ProgressEvent[] {
  return daysAgo.map((d, i) =>
    event({ kind: "time", ref: "session", data: { ms: minutes * MINUTE_MS } }, NOW - d * DAY_MS, i),
  );
}

const withLesson = (events: ProgressEvent[]): ProgressState =>
  replay(
    [event({ kind: "lesson", ref: FIRST?.id, data: {} }, NOW - 2 * DAY_MS, 99), ...events],
    CONTENT,
  );

describe("progressView", () => {
  it("gives a new learner the empty state: no streak, no weeks, unit 1 active, others locked", () => {
    const view = progressView(CONTENT, emptyState(), NOW, 0);
    expect(view.streak).toEqual({ days: 0, longest: 0, petalsThisWeek: 0, weeks: [] });
    expect(view.phrasesLearned).toBe(0);
    expect(view.unitsDone).toBe(0);
    expect(view.weakSkills).toEqual([]);
    expect(view.units[0]).toMatchObject({ number: 1, state: "active", steadyPct: 0, petals: 1 });
    expect(view.units[1]).toMatchObject({
      state: "locked",
      unlockHint: "Opens when unit 1 is 70% steady",
    });
    expect(view.units[2]).toMatchObject({ state: "locked", unlockHint: "Opens after unit 2" });
  });

  it("reports the real streak, the longest run, this week's petals and minutes", () => {
    // Today and the two days before (Mon 28, Tue 29, Wed 30) plus an older 2-day run.
    const state = withLesson(practice([0, 1, 2, 10, 11], 4));
    const view = progressView(CONTENT, state, NOW, 0);
    expect(view.streak.days).toBe(3);
    expect(view.streak.longest).toBe(3);
    expect(view.streak.petalsThisWeek).toBe(3);
    expect(view.minutesThisWeek).toBe(12);
  });

  it("labels the last four weeks by their Monday, the current one 'This week'", () => {
    const state = withLesson(practice([0, 8], 3));
    const { weeks } = progressView(CONTENT, state, NOW, 0).streak;
    expect(weeks.map((w) => w.label)).toEqual(["Sep 7", "Sep 14", "Sep 21", "This week"]);
    // 8 days ago is Tue 22 Sep, in the week of 21 Sep.
    expect(weeks.map((w) => w.petals)).toEqual([0, 0, 1, 1]);
  });

  it("counts a learned lesson's live phrases and shows unit 1 active with its progress", () => {
    const view = progressView(CONTENT, withLesson([]), NOW, 0);
    const live = FIRST?.items.filter((i) => !i.removed).length;
    expect(view.phrasesLearned).toBe(live);
    expect(view.units[0]?.state).toBe("active");
  });
});

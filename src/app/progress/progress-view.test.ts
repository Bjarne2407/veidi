import { describe, expect, it } from "vitest";

import { eventSchema, type ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { emptyState, replay } from "@/domain/reducer";
import { PETAL_MS } from "@/domain/stats";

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

// One time event of `ms` on each of the given days ago, ids from `firstId` up so none collide.
const practiceMs = (daysAgo: number[], ms: number, firstId: number): ProgressEvent[] =>
  daysAgo.map((d, i) =>
    event({ kind: "time", ref: "session", data: { ms } }, NOW - d * DAY_MS, firstId + i),
  );

describe("progressView", () => {
  it("gives a new learner the empty state: no streak, no weeks, unit 1 active, others locked", () => {
    const view = progressView(CONTENT, emptyState(), NOW, 0);
    expect(view.streak).toEqual({ days: 0, longest: 0, petalsThisWeek: 0, weeks: [] });
    expect(view.phrasesLearned).toBe(0);
    expect(view.unitsDone).toBe(0);
    expect(view.weakSkills).toEqual([]);
    expect(view.units[0]).toMatchObject({ number: 1, state: "active", steadyPct: 0, petals: 1 });
    // Units 2 and 3 open without the 70% gate (plan 48), unit 4 behind unit 3's.
    expect(view.units[1]).toMatchObject({ state: "locked", unlockHint: "Opens after unit 1" });
    expect(view.units[2]).toMatchObject({ state: "locked", unlockHint: "Opens after unit 2" });
    expect(view.units[3]).toMatchObject({ state: "locked", unlockHint: "Opens after unit 3" });
  });

  it("shows a unit with a started lesson active while the unit before is not solid", () => {
    // Unit 1's first lesson and unit 2's first lesson started, nothing steady yet.
    const u2 = CONTENT.units[1]?.lessons[0]?.id;
    const state = withLesson([event({ kind: "lesson", ref: u2, data: {} }, NOW - DAY_MS, 98)]);
    const units = progressView(CONTENT, state, NOW, 0).units;
    expect(units.slice(0, 2).map((u) => u.state)).toEqual(["active", "active"]);
    expect(units[2]).toMatchObject({ state: "locked", unlockHint: "Opens after unit 2" });
    expect(units[3]).toMatchObject({ state: "locked", unlockHint: "Opens after unit 3" });
  });

  it("locks unit 4 behind unit 3's 70% gate as before", () => {
    // A lesson started in each of units 1, 2 and 3, nothing steady yet.
    const started = [1, 2].map((u, n) =>
      event(
        { kind: "lesson", ref: CONTENT.units[u]?.lessons[0]?.id, data: {} },
        NOW - DAY_MS,
        97 + n,
      ),
    );
    const units = progressView(CONTENT, withLesson(started), NOW, 0).units;
    expect(units.map((u) => u.state).slice(0, 4)).toEqual(["active", "active", "active", "locked"]);
    expect(units[3]).toMatchObject({ unlockHint: "Opens when unit 3 is 70% steady" });
    expect(units[4]).toMatchObject({ state: "locked", unlockHint: "Opens after unit 4" });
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

  it("counts a day toward the week and the longest run only from exactly 3 minutes", () => {
    // Today 1 minute, yesterday 179,999 ms, two days ago exactly 3 minutes.
    const state = withLesson([
      ...practiceMs([0], MINUTE_MS, 50),
      ...practiceMs([1], PETAL_MS - 1, 51),
      ...practiceMs([2], PETAL_MS, 52),
    ]);
    // All three days reached the state, so the threshold is what drops two of them.
    expect(
      Object.values(state.days)
        .map((d) => d.practiceMs)
        .sort((a, b) => a - b),
    ).toEqual([MINUTE_MS, PETAL_MS - 1, PETAL_MS]);
    const { streak } = progressView(CONTENT, state, NOW, 0);
    expect(streak.longest).toBe(1);
    expect(streak.weeks.at(-1)?.petals).toBe(1);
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

describe("progressView lessons", () => {
  it("gives each unit its lessons in content order with id and title", () => {
    const view = progressView(CONTENT, emptyState(), NOW, 0);
    expect(view.units).toHaveLength(CONTENT.units.length);
    view.units.forEach((u, i) => {
      const lessons = CONTENT.units[i]?.lessons ?? [];
      expect(u.lessons.map((l) => [l.id, l.title])).toEqual(lessons.map((l) => [l.id, l.title]));
    });
  });

  it("marks an introduced lesson learned and the others not", () => {
    const unit = progressView(CONTENT, withLesson([]), NOW, 0).units[0];
    expect(unit?.lessons.map((l) => [l.id, l.learned])).toEqual(
      CONTENT.units[0]?.lessons.map((l, i) => [l.id, i === 0]),
    );
  });

  it("lists a locked unit's lessons, none of them learned", () => {
    const units = progressView(CONTENT, withLesson([]), NOW, 0).units;
    const locked = units.filter((u) => u.state === "locked");
    expect(locked.length).toBeGreaterThan(0);
    for (const u of locked) {
      expect(u.lessons.length).toBeGreaterThan(0);
      expect(u.lessons.every((l) => !l.learned)).toBe(true);
    }
  });
});

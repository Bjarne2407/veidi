import { describe, expect, it } from "vitest";

import { contentSchema } from "@/contracts/content";
import { eventSchema } from "@/contracts/events";
import { replay } from "@/domain/reducer";
import { content as generated } from "@/generated/content";

import {
  earlyMissed,
  type GapDay,
  isStarved,
  longestLessonGap,
  profiles,
  simulate,
} from "./simulate-learner";

// A day with a new lesson, and n days without one, each with `left` lessons not started yet.
const lessonDay = (left = 5): GapDay => ({ lessonsStarted: 1, lessonsRemaining: left });
const quietDays = (n: number, left = 5): GapDay[] =>
  Array.from({ length: n }, () => ({ lessonsStarted: 0, lessonsRemaining: left }));

describe("longestLessonGap and isStarved", () => {
  it("does not call seven days in a row without a new lesson starved", () => {
    const days = [lessonDay(), ...quietDays(7), lessonDay(4)];
    expect(longestLessonGap(days)).toBe(7);
    expect(isStarved(days)).toBe(false);
  });

  it("calls eight days in a row without a new lesson starved", () => {
    const days = [lessonDay(), ...quietDays(8), lessonDay(4)];
    expect(longestLessonGap(days)).toBe(8);
    expect(isStarved(days)).toBe(true);
  });

  it("counts a day with no due cards and a day off like any other day", () => {
    const nothingDue = { due: 0, practised: true, lessonsStarted: 0, lessonsRemaining: 5 };
    const dayOff = { due: 12, practised: false, lessonsStarted: 0, lessonsRemaining: 5 };
    const days = [lessonDay(), ...quietDays(3), nothingDue, dayOff, ...quietDays(3), lessonDay(4)];
    expect(longestLessonGap(days)).toBe(8);
    expect(isStarved(days)).toBe(true);
  });

  it("does not count the days after the course's final lesson was started", () => {
    const days = [lessonDay(1), ...quietDays(2, 1), lessonDay(0), ...quietDays(20, 0)];
    expect(longestLessonGap(days)).toBe(2);
    expect(isStarved(days)).toBe(false);
  });

  it("counts a run that reaches the last simulated day while lessons remain", () => {
    const days = [lessonDay(), ...quietDays(2), lessonDay(4), ...quietDays(8, 4)];
    expect(longestLessonGap(days)).toBe(8);
    expect(isStarved(days)).toBe(true);
  });

  it("takes the longest of several runs", () => {
    const days = [...quietDays(3), lessonDay(), ...quietDays(5), lessonDay(4), ...quietDays(1, 4)];
    expect(longestLessonGap(days)).toBe(5);
  });
});

describe("earlyMissed", () => {
  it("counts practised days without a new lesson while early lessons remain", () => {
    // 3 lessons in units 4 and on; the early ones are gone once 3 or fewer remain.
    const day = (lessonsStarted: number, lessonsRemaining: number, practised = true) => ({
      lessonsStarted,
      lessonsRemaining,
      practised,
    });
    const days = [day(1, 5), day(0, 5), day(0, 5, false), day(1, 4), day(1, 3), day(0, 3)];
    expect(earlyMissed(days, 3)).toBe(1);
  });
});

describe("profiles", () => {
  it("names 18 learners: three accuracies, three speeds, two schedules", () => {
    const names = profiles().map((p) => p.name);
    expect(new Set(names).size).toBe(18);
    expect(names).toContain("acc85-typical-daily");
    expect(names).toContain("acc70-slow-gaps");
  });
});

describe("simulate", () => {
  const content = contentSchema.parse(generated);
  const profile = profiles().find((p) => p.name === "acc85-typical-daily")!;
  const run = simulate(profile, content, 4);

  it("gives the same days and events when run again", () => {
    const again = simulate(profile, content, 4);
    expect(again.days).toEqual(run.days);
    expect(again.events).toEqual(run.events);
  });

  it("logs events the contract accepts, each with its own id", () => {
    for (const event of run.events) expect(eventSchema.parse(event)).toEqual(event);
    expect(new Set(run.events.map((e) => e.id)).size).toBe(run.events.length);
  });

  it("ends in the state a replay of its event log gives", () => {
    expect(replay(run.events, content)).toEqual(run.state);
  });

  it("starts the first lesson on day 1 and stamps answers with the profile's seconds", () => {
    expect(run.days[0]).toMatchObject({ day: 1, practised: true, lessonIds: "u01-1" });
    const answers = run.events.filter((e) => e.kind === "answer");
    expect(answers.length).toBeGreaterThan(0);
    expect(answers.every((e) => e.data.ms === 9000 && e.offsetMin === 180)).toBe(true);
    expect(answers.every((e) => e.data.rating !== 4)).toBe(true);
  });

  it("logs the session's minutes as time events", () => {
    const timeMs = run.events
      .filter((e) => e.kind === "time")
      .reduce((sum, e) => sum + e.data.ms, 0);
    expect(timeMs / 60_000).toBeCloseTo(
      run.days.reduce((sum, d) => sum + d.minutes, 0),
      0,
    );
    // Slices are capped against an idle tab (P5), so a day's minutes stay within its
    // session's wall clock: the first slice plus first to last slice end.
    const firstAt = run.events[0]?.at ?? 0;
    const day2 = run.events.filter(
      (e) => e.kind === "time" && Math.round((e.at - firstAt) / 86_400_000) === 1,
    );
    const day2Ms = day2.reduce((sum, e) => sum + (e.kind === "time" ? e.data.ms : 0), 0);
    const first = day2[0];
    const last = day2.at(-1);
    const wallMs = first?.kind === "time" && last ? last.at - first.at + first.data.ms : 0;
    expect(run.days[1]?.minutes).toBe(Math.round(day2Ms / 6000) / 10);
    expect(day2Ms).toBeGreaterThan(0);
    expect(day2Ms).toBeLessThanOrEqual(wallMs);
  });
});

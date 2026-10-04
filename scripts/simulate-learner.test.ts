import { describe, expect, it } from "vitest";

import { contentSchema } from "@/contracts/content";
import { eventSchema } from "@/contracts/events";
import { replay } from "@/domain/reducer";
import { content as generated } from "@/generated/content";

import { profiles, simulate } from "./simulate-learner";
import { longestFailRun } from "./simulate-learner-report";

const content = contentSchema.parse(generated);
const profileNamed = (name: string) => profiles().find((p) => p.name === name)!;

describe("profiles", () => {
  it("names 18 steady learners, the eager one and the one who tests out", () => {
    const names = profiles().map((p) => p.name);
    expect(new Set(names).size).toBe(20);
    expect(names).toContain("acc85-typical-daily");
    expect(names).toContain("acc70-slow-gaps");
    expect(profileNamed("eager")).toMatchObject({ accuracy: 0.97, secPerAnswer: 5 });
    expect(profileNamed("test-out")).toMatchObject({ accuracy: 0.97, secPerAnswer: 5 });
  });
});

describe("simulate", () => {
  const profile = profileNamed("acc85-typical-daily");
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

// Whole runs: about 2 s alone, slower when the suite runs files in parallel.
describe("simulate with unit tests", { timeout: 30_000 }, () => {
  it("lets the eager learner introduce every lesson within 7 days", () => {
    const run = simulate(profileNamed("eager"), content, 7);
    const lessons = content.units.flatMap((u) => u.lessons);
    expect(Object.keys(run.state.lessons)).toHaveLength(lessons.length);
    expect(run.days.find((d) => d.lessonsRemaining === 0)?.day).toBeLessThanOrEqual(7);
    expect(run.attempts.every((a) => a.passed)).toBe(true);
    expect(replay(run.events, content)).toEqual(run.state);
  });

  it("never lets an 85% daily learner fail one unit's test 3 times in a row", () => {
    const names = profiles().filter((p) => p.accuracy === 0.85 && p.schedule === "daily");
    expect(names).toHaveLength(3);
    for (const profile of names) {
      const run = simulate(profile, content);
      expect(run.attempts.length).toBeGreaterThan(0);
      expect(longestFailRun(run.attempts), profile.name).toBeLessThan(3);
    }
  });

  it("tests out of every unit on day 1, logging test events and no answers", () => {
    const run = simulate(profileNamed("test-out"), content, 2);
    const day1 = run.events.filter((e) => e.at < run.events[0]!.at + 86_400_000 / 2);
    expect(day1.filter((e) => e.kind === "test")).toHaveLength(content.units.length);
    expect(day1.some((e) => e.kind === "answer" || e.kind === "lesson")).toBe(false);
    expect(run.days[0]?.lessonsStarted).toBe(0);
    for (const event of run.events) expect(eventSchema.parse(event)).toEqual(event);
    expect(replay(run.events, content)).toEqual(run.state);
  });
});

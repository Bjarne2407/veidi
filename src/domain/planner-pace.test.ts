// Decision P4 against the 2026-10-01 diagnosis: a fast guest in a 10-minute
// session got three lessons in 3.6 minutes. Re-run through the planner and reducer at
// the guest's pace, a timed session now introduces one lesson.
import { describe, expect, it } from "vitest";

import type { Activity } from "@/contracts/activity";
import type { ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import {
  PACE_CONTENT,
  PACE_INTRO_MS,
  PACE_OFFSET,
  PACE_START,
  paceAnswerMs,
  paceDump,
  type PaceEventMaker,
  paceEventMaker,
} from "@/domain/__fixtures__/pace-content";
import { newSession, planNext, type Session } from "@/domain/planner";
import { apply, replay } from "@/domain/reducer";

const MIN = 60_000;
const SOUND_MS = 30_000;
const MAX_STEPS = 200;

const plan = (state: ProgressState, session: Session, nowMs: number) =>
  planNext(PACE_CONTENT, state, session, nowMs, PACE_OFFSET);

const describeActivity = (a: Activity): string => {
  switch (a.kind) {
    case "card": {
      return `card ${a.id} ${a.mode}${a.isExtra ? " extra" : ""}`;
    }
    case "lesson": {
      return `lesson ${a.lesson.id}`;
    }
    case "dialogue": {
      return `dialogue ${a.dialogue.id}`;
    }
    case "sound": {
      return `sound ${a.tag}`;
    }
  }
};

interface Run {
  state: ProgressState;
  session: Session;
  nowMs: number;
  answers: number;
}

// Does what the guest did: reads a lesson intro, answers Good at the dump's
// pace, gets a sound drill right. Returns the events and the time it took.
function complete(make: PaceEventMaker, run: Run, a: Activity): [ProgressEvent, Session, number] {
  const { session, nowMs } = run;
  switch (a.kind) {
    case "card": {
      const ms = paceAnswerMs(run.answers);
      const data = { mode: a.mode, result: "ok", rating: 3, ms };
      const seen = new Set([...session.seen, a.id]);
      return [make(nowMs + ms, "answer", a.id, data), { ...session, seen }, ms];
    }
    case "lesson": {
      const lessons = [...session.lessons, a.lesson.id];
      return [make(nowMs, "lesson", a.lesson.id, {}), { ...session, lessons }, PACE_INTRO_MS];
    }
    case "sound": {
      const soundDone = new Set([...session.soundDone, a.tag]);
      const event = make(nowMs + SOUND_MS, "sound", a.tag, { isCorrect: true });
      return [event, { ...session, soundDone }, SOUND_MS];
    }
    case "dialogue": {
      const dialoguesDone = new Set([...session.dialoguesDone, a.dialogue.id]);
      const event = make(nowMs, "dialogue", a.dialogue.id, { score: 1, of: 1 });
      return [event, { ...session, dialoguesDone }, 90_000];
    }
  }
}

// Plans and completes activities until the planner has nothing left, or
// `steps` of them; one line per activity, with the second it started.
function runSession(
  make: PaceEventMaker,
  start: Run,
  steps = MAX_STEPS,
): { lines: string[]; end: Run } {
  let run = start;
  const lines: string[] = [];
  for (let step = 0; step < steps; step++) {
    const { activity, session } = plan(run.state, run.session, run.nowMs);
    if (!activity) return { lines, end: run };
    const secs = Math.round((run.nowMs - start.session.startMs) / 1000);
    lines.push(`+${secs}s ${describeActivity(activity)}`);
    const [event, next, ms] = complete(make, { ...run, session }, activity);
    run = {
      state: apply(run.state, event, PACE_CONTENT),
      session: next,
      nowMs: run.nowMs + ms,
      answers: run.answers + (activity.kind === "card" ? 1 : 0),
    };
  }
  if (steps === MAX_STEPS) throw new Error(`no end after ${MAX_STEPS} activities`);
  return { lines, end: run };
}

const fresh = (minutes: 10 | null): Run => ({
  state: replay([], PACE_CONTENT),
  session: newSession(PACE_START, minutes),
  nowMs: PACE_START,
  answers: 0,
});

const U01_1 = PACE_CONTENT.units[0]!.lessons[0]!.items.map((i) => i.id);

describe("one new lesson per timed session", () => {
  it("has a dump of the 2026-10-01 guest: three lessons in 3.6 minutes", () => {
    const dump = paceDump(paceEventMaker());
    // The guest answered u01-1's 13 cards once, then took u01-2, then u01-3.
    expect(dump.slice(0, 15).map((e) => `${e.kind} ${e.ref}`)).toEqual([
      "lesson u01-1",
      ...U01_1.map((id) => `answer ${id}`),
      "lesson u01-2",
    ]);
    expect(dump.at(-1)!.ref).toBe("u01-3");
    expect(dump.at(-1)!.at + PACE_INTRO_MS - PACE_START).toBe(3.6 * MIN);
  });

  it("re-runs the 2026-10-01 guest's pace: one lesson, its cards twice, then the next", () => {
    const { lines } = runSession(paceEventMaker(), fresh(10));
    const tiles = U01_1.map((id) => `card ${id} tiles`);
    // The second showing, mixed (plan 48): hashed from id and reps.
    const typed = [
      "c01-1-02",
      "c01-1-06",
      "c01-1-08",
      "d01-01",
      "d01-08",
      "c01-1-07",
      "c01-1-03",
      "c01-1-04",
      "u01-2-09",
      "c01-1-09",
      "u01-2-08",
      "c01-1-01",
      "c01-1-05",
    ].map((id) => `card ${id} produce`);
    // The sound note is followed by a drill on one of its sounds. Where the
    // dump took u01-2 after the cards, they come round again (learn-ahead),
    // typed after one correct tile answer and in a mixed order. No extras are
    // left (no drill as a filler, plan 48), so the next lesson follows.
    expect(lines.slice(0, 29).map((l) => l.replace(/^\+\d+s /, ""))).toEqual([
      "lesson u01-1",
      "sound s:o-tilde",
      ...tiles,
      ...typed,
      "lesson u01-2",
    ]);
    expect(lines[1]).toBe("+47s sound s:o-tilde");
    expect(lines[15]).toBe("+116s card c01-1-02 produce");
    // The next lesson comes only once nothing else is left.
    expect(lines[28]).toBe("+156s lesson u01-2");
    // Its sound note gets no drill: the session had its one.
    expect(lines[29]).toBe("+203s card c01-2-01 tiles");
  });

  it("gives an open session the next lesson as soon as nothing is due", () => {
    const { lines } = runSession(paceEventMaker(), fresh(null));
    expect(lines.slice(0, 16)).toEqual([
      "+0s lesson u01-1",
      "+47s sound s:o-tilde",
      ...U01_1.map((id, n) => `${lines[n + 2]!.split(" ")[0]!} card ${id} tiles`),
      "+116s lesson u01-2",
    ]);
  });

  it("starts the next lesson once nothing is left, in the session or a keep-going round", () => {
    // Stopped after u01-1, its sound drill and its cards twice: no drill is left as a filler.
    const { end } = runSession(paceEventMaker(), fresh(10), 28);
    expect(end.session.lessons).toEqual(["u01-1"]);
    expect(plan(end.state, end.session, end.nowMs).activity).toMatchObject({
      kind: "lesson",
      lesson: { id: "u01-2" },
    });
    const keepGoing = newSession(end.nowMs, 10);
    expect(plan(end.state, keepGoing, end.nowMs).activity).toMatchObject({
      kind: "lesson",
      lesson: { id: "u01-2" },
    });
  });
});

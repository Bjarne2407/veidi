// Golden session (plan 09 step 5, the one snapshot the standards allow): a
// scripted 10-minute session run the way the session controller (plan 14)
// would, against fixture content and a fixed clock.
import { describe, expect, it } from "vitest";

import type { Activity } from "@/contracts/activity";
import type { Item } from "@/contracts/content";
import {
  type AnswerMode,
  type AnswerResult,
  eventSchema,
  type ProgressEvent,
} from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { NOW, OFFSET, PLANNER_CONTENT } from "@/domain/__fixtures__/planner-content";
import { msPerChar, ratingFor } from "@/domain/grading";
import { newSession, planNext, type Session } from "@/domain/planner";
import { apply, replay } from "@/domain/reducer";

const MIN = 60_000;
const DAY_MS = 86_400_000;
const MAX_STEPS = 200;
// Time each activity takes in the script.
const STEP_MS = { card: 20_000, lesson: 60_000, dialogue: 90_000, sound: 45_000 } as const;
const ANSWER_MS = 6_000;

const ITEMS = new Map<string, Item>(
  PLANNER_CONTENT.units.flatMap((u) => u.lessons.flatMap((l) => l.items.map((i) => [i.id, i]))),
);

// Event ids are FSRS fuzz seeds, so each run numbers its own from zero.
function eventMaker() {
  let seq = 0;
  return (at: number, kind: string, ref: string, data: object): ProgressEvent => {
    const n = (seq++).toString(16).padStart(12, "0");
    const id = `01923b4c-5d6e-7000-8abc-${n}`;
    return eventSchema.parse({ id, at, offsetMin: OFFSET, kind, ref, data });
  };
}

type Make = ReturnType<typeof eventMaker>;

// The answer event a controller would record, graded with the reducer's rating rule.
function answer(
  make: Make,
  state: ProgressState,
  at: number,
  ref: string,
  mode: AnswerMode,
  result: AnswerResult,
): ProgressEvent {
  const card = state.cards[ref]!;
  const rating = ratingFor({
    result,
    mode,
    card,
    msPerChar: msPerChar(ANSWER_MS, undefined),
    speedMsPerChar: state.speedMsPerChar,
  });
  return make(at, "answer", ref, { mode, result, rating, ms: ANSWER_MS });
}

// An answer in the history: at, item, mode, result.
type Scripted = [number, string, AnswerMode, AnswerResult];

const UNIT1 = Array.from({ length: 10 }, (_, n) => `u01-w${n}`);

// Unit 1 learned ten days ago (two tile answers each), reviewed five days ago.
// u01-w0 and u01-w1 lapsed then, so they are due again today; the rest are
// settled, which opens the unit gate. So today starts with two due reviews and
// lesson u02-1 open.
function history(make: Make): ProgressState {
  const learned = NOW - 10 * DAY_MS;
  const reviewed = NOW - 5 * DAY_MS;
  const script: Scripted[] = [
    ...UNIT1.map((ref, n): Scripted => [learned + (n + 1) * MIN, ref, "tiles", "ok"]),
    ...UNIT1.map((ref, n): Scripted => [learned + (n + 15) * MIN, ref, "tiles", "ok"]),
    ...UNIT1.map((ref, n): Scripted => [
      reviewed + (n + 1) * MIN,
      ref,
      "produce",
      n < 2 ? "wrong" : "ok",
    ]),
    [reviewed + 20 * MIN, "u01-w0", "produce", "ok"],
    [reviewed + 21 * MIN, "u01-w1", "produce", "ok"],
  ];
  let state = replay(
    [make(learned, "lesson", "u01-1", {}), make(learned, "lesson", "u01-2", {})],
    PLANNER_CONTENT,
  );
  for (const [at, ref, mode, result] of script) {
    state = apply(state, answer(make, state, at, ref, mode, result), PLANNER_CONTENT);
  }
  return state;
}

function describeActivity(activity: Activity): string {
  switch (activity.kind) {
    case "card": {
      const extra = activity.isExtra
        ? ` extra${activity.focus ? ` focus=${activity.focus}` : ""}`
        : "";
      return `card ${activity.id} ${activity.mode}${extra}`;
    }
    case "lesson": {
      return `lesson ${activity.lesson.id}`;
    }
    case "dialogue": {
      return `dialogue ${activity.dialogue.id}`;
    }
    case "sound": {
      return `sound ${activity.tag} pairs=${activity.pairs.length}`;
    }
  }
}

const clock = (ms: number): string =>
  `+${Math.floor(ms / MIN)}:${String(Math.floor((ms % MIN) / 1000)).padStart(2, "0")}`;

// What the controller does with an activity: record its events and note it in the session.
function complete(
  make: Make,
  state: ProgressState,
  session: Session,
  activity: Activity,
  at: number,
  answers: number,
): [ProgressEvent[], Session] {
  switch (activity.kind) {
    case "card": {
      // Every 4th answer of the session is wrong.
      const result = answers % 4 === 3 ? "wrong" : "ok";
      const topic = ITEMS.get(activity.id)!.tags.find((t) => t.startsWith("t:")) ?? null;
      const seen = new Set([...session.seen, activity.id]);
      return [
        [answer(make, state, at, activity.id, activity.mode, result)],
        { ...session, seen, lastTopic: topic },
      ];
    }
    case "lesson": {
      const lessons = [...session.lessons, activity.lesson.id];
      return [[make(at, "lesson", activity.lesson.id, {})], { ...session, lessons }];
    }
    case "dialogue": {
      const done = new Set([...session.dialoguesDone, activity.dialogue.id]);
      const event = make(at, "dialogue", activity.dialogue.id, { score: 1, of: 1 });
      return [[event], { ...session, dialoguesDone: done }];
    }
    case "sound": {
      const done = new Set([...session.soundDone, activity.tag]);
      return [
        [make(at, "sound", activity.tag, { isCorrect: true })],
        { ...session, soundDone: done },
      ];
    }
  }
}

// Plans, completes and times activities until the planner has nothing left.
function runSession(): string[] {
  const make = eventMaker();
  let state = history(make);
  let session = newSession(NOW, 10);
  let nowMs = NOW;
  let answers = 0;
  const lines: string[] = [];
  for (let step = 0; step < MAX_STEPS; step++) {
    const plan = planNext(PLANNER_CONTENT, state, session, nowMs, OFFSET);
    const activity = plan.activity;
    if (!activity) return lines;
    lines.push(`${clock(nowMs - NOW)} ${describeActivity(activity)}`);
    const [events, next] = complete(make, state, plan.session, activity, nowMs, answers);
    if (activity.kind === "card") answers++;
    const spent = STEP_MS[activity.kind];
    nowMs += spent;
    for (const event of [...events, make(nowMs, "time", "session", { ms: spent })]) {
      state = apply(state, event, PLANNER_CONTENT);
    }
    session = next;
  }
  throw new Error(`no end after ${MAX_STEPS} activities`);
}

describe("golden session", () => {
  it("plans a scripted 10-minute session in a stable order", () => {
    expect(runSession()).toMatchInlineSnapshot(`
      [
        "+0:00 card u01-w0 produce",
        "+0:20 card u01-w1 produce",
        "+0:40 lesson u02-1",
        "+1:40 card u02-kohv tiles",
        "+2:00 card u02-tee tiles",
        "+2:20 card u02-vesi tiles",
        "+2:40 card u02-tee tiles",
        "+3:00 card u02-tee produce",
        "+3:20 card u02-kohv produce",
        "+3:40 card u02-kohv produce",
        "+4:00 card u02-kohv produce",
        "+4:20 card u02-vesi cloze",
        "+4:40 dialogue u01-dialogue",
        "+6:10 card u01-w2 produce extra focus=m:produce",
        "+6:30 card u01-w2 produce",
        "+6:50 card u01-w3 produce extra focus=m:produce",
        "+7:10 card u01-w4 produce extra focus=m:produce",
        "+7:30 card u01-w5 produce extra focus=m:produce",
        "+7:50 card u01-w5 produce",
        "+8:10 card u01-w6 produce extra focus=m:produce",
        "+8:30 sound s:vowel pairs=1",
        "+9:15 card u01-w7 produce extra focus=m:produce",
        "+9:35 card u01-w9 produce extra focus=m:produce",
        "+9:55 card u01-w9 produce",
      ]
    `);
  });

  it("gives the same session on every run", () => {
    expect(runSession()).toEqual(runSession());
  });
});

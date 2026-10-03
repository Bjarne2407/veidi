// Plan 48: a learner who does what SessionController (src/client) does on each
// move, without the client: planNext, then the events the controller would
// record for the activity (answer, sound, lesson, dialogue), folded in with
// apply, then the time slice up to the move on. The clock is the learner's
// own: it starts where the caller says and moves by the fixed times below.
// Every answer is right; answer times cycle 3, 4, 5 s.
import type {
  Activity,
  CardActivity,
  DialogueActivity,
  LessonActivity,
  SoundActivity,
} from "@/contracts/activity";
import type { Content, Item } from "@/contracts/content";
import { type AnswerMode, eventSchema, type ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { FIRST_DAY_CONTENT } from "@/domain/__fixtures__/first-day-content";
import { answersFor, grade, msPerChar, ratingFor } from "@/domain/grading";
import { newSession, planNext, type Session, type SessionKind } from "@/domain/planner";
import { apply, emptyState } from "@/domain/reducer";
import { lessonStatus } from "@/domain/stats";

// 2026-10-02 17:00 in Tallinn (+180), the start of the first session.
export const FIRST_DAY_START = Date.UTC(2026, 9, 2, 14, 0);
const FIRST_DAY_OFFSET = 180;
// Reading a lesson's intro screens.
const INTRO_MS = 47_000;
// Picks in one sound drill: TRIALS in src/app/session/sound-trials.ts.
const SOUND_PICKS = 6;
const PICK_MS = 3_000;
const DIALOGUE_MS = 60_000;
// Reading the summary before "keep going".
const KEEP_GOING_MS = 10_000;

// A session that plans this many activities is a bug, not a long session.
const MAX_MOVES = 500;

// The nth answer time: 3, 4, 5, 3, 4, 5 … s.
const answerMs = (n: number): number => 3_000 + (n % 3) * 1_000;

// One planned activity, as the learner met it.
export interface Move {
  atMs: number;
  kind: Activity["kind"];
  // Card id, lesson id, sound tag or dialogue id.
  ref: string;
  mode?: AnswerMode;
  isExtra?: boolean;
  // A card only: its due time had passed when it was picked.
  wasDue?: boolean;
}

export interface SessionRun {
  startMs: number;
  // When the planner returned no activity.
  endMs: number;
  moves: Move[];
  // The session value the planner returned last.
  session: Session;
}

export interface Learner {
  // One session of `kind` from the learner's clock, played to its end.
  session: (kind: SessionKind) => SessionRun;
  // Time passes without practice.
  wait: (ms: number) => void;
  progress: () => ProgressState;
  nowMs: () => number;
}

const topicOf = (item: Item): string | null => item.tags.find((t) => t.startsWith("t:")) ?? null;

function moveOf(activity: Activity, progress: ProgressState, atMs: number): Move {
  switch (activity.kind) {
    case "card": {
      const dueAtMs = progress.cards[activity.id]?.dueAtMs ?? null;
      const { id: ref, mode, isExtra } = activity;
      return {
        atMs,
        kind: "card",
        ref,
        mode,
        isExtra,
        wasDue: dueAtMs !== null && dueAtMs <= atMs,
      };
    }
    case "lesson": {
      return { atMs, kind: "lesson", ref: activity.lesson.id };
    }
    case "sound": {
      return { atMs, kind: "sound", ref: activity.tag };
    }
    case "dialogue": {
      return { atMs, kind: "dialogue", ref: activity.dialogue.id };
    }
  }
}

// What the learner and its controller hold between moves.
interface Run {
  readonly content: Content;
  readonly offsetMin: number;
  readonly items: ReadonlyMap<string, Item>;
  progress: ProgressState;
  session: Session;
  nowMs: number;
  sliceStartMs: number;
  // Events logged so far: the next event id.
  seq: number;
  answers: number;
}

// The controller's log: stamp the event now, fold it in.
function log(run: Run, kind: ProgressEvent["kind"], ref: string, data: object): void {
  const id = `01924a3b-2c1d-7000-8abc-${(run.seq++).toString(16).padStart(12, "0")}`;
  const event = eventSchema.parse({ id, at: run.nowMs, offsetMin: run.offsetMin, kind, ref, data });
  run.progress = apply(run.progress, event, run.content);
}

function patch(run: Run, fields: Partial<Session>): void {
  run.session = { ...run.session, ...fields };
}

function answerCard(run: Run, activity: CardActivity): void {
  const item = run.items.get(activity.id);
  const card = run.progress.cards[activity.id];
  if (!item || !card) throw new Error(`card not introduced: ${activity.id}`);
  const { mode } = activity;
  const ms = answerMs(run.answers++);
  run.nowMs += ms;
  const answer = answersFor(item, mode)[0] ?? item.et;
  const result = grade(answer, item, mode);
  const { speedMsPerChar } = run.progress;
  const rating = ratingFor({
    result,
    mode,
    card,
    msPerChar: msPerChar(ms, answer),
    speedMsPerChar,
  });
  log(run, "answer", activity.id, { mode, result, rating, ms, answer });
  patch(run, {
    seen: new Set(run.session.seen).add(activity.id),
    answers: run.session.answers + 1,
    lastTopic: topicOf(item),
  });
}

function drill(run: Run, activity: SoundActivity): void {
  for (let n = 0; n < SOUND_PICKS; n++) {
    run.nowMs += PICK_MS;
    log(run, "sound", activity.tag, { isCorrect: true });
  }
  patch(run, { soundDone: new Set(run.session.soundDone).add(activity.tag) });
}

function playDialogue(run: Run, { dialogue }: DialogueActivity): void {
  run.nowMs += DIALOGUE_MS;
  const of = dialogue.questions.length;
  log(run, "dialogue", dialogue.id, { score: of, of });
  patch(run, { dialoguesDone: new Set(run.session.dialoguesDone).add(dialogue.id) });
}

function introduce(run: Run, { lesson }: LessonActivity): void {
  run.nowMs += INTRO_MS;
  log(run, "lesson", lesson.id, {});
  patch(run, { lessons: [...run.session.lessons, lesson.id] });
}

// The activity done, then the controller's advance: close the time slice.
function play(run: Run, activity: Activity): void {
  if (activity.kind === "card") answerCard(run, activity);
  else if (activity.kind === "sound") drill(run, activity);
  else if (activity.kind === "dialogue") playDialogue(run, activity);
  else introduce(run, activity);
  const ms = run.nowMs - run.sliceStartMs;
  run.sliceStartMs = run.nowMs;
  if (ms > 0) log(run, "time", "session", { ms });
}

function playSession(run: Run, kind: SessionKind): SessionRun {
  run.session = newSession(run.nowMs, kind);
  run.sliceStartMs = run.nowMs;
  const moves: Move[] = [];
  for (;;) {
    if (moves.length >= MAX_MOVES) throw new Error(`no end after ${MAX_MOVES} moves`);
    const plan = planNext(run.content, run.progress, run.session, run.nowMs, run.offsetMin);
    run.session = plan.session;
    if (!plan.activity) break;
    moves.push(moveOf(plan.activity, run.progress, run.nowMs));
    play(run, plan.activity);
  }
  return { startMs: run.session.startMs, endMs: run.nowMs, moves, session: run.session };
}

// A learner with no progress, at `startMs`. Event ids (the FSRS fuzz seeds)
// are numbered from zero per learner, so every run is the same.
export function createLearner(
  content: Content = FIRST_DAY_CONTENT,
  startMs: number = FIRST_DAY_START,
  offsetMin: number = FIRST_DAY_OFFSET,
): Learner {
  const items = new Map(
    content.units.flatMap((u) => u.lessons.flatMap((l) => l.items.map((i) => [i.id, i] as const))),
  );
  const run: Run = {
    content,
    offsetMin,
    items,
    progress: emptyState(),
    session: newSession(startMs, { kind: "lesson" }),
    nowMs: startMs,
    sliceStartMs: startMs,
    seq: 0,
    answers: 0,
  };
  return {
    session: (kind) => playSession(run, kind),
    wait: (ms) => {
      run.nowMs += ms;
    },
    progress: () => run.progress,
    nowMs: () => run.nowMs,
  };
}

// The first day of plan 48's goal: the first visit's lesson session, then
// "keep going" twice, each a fresh session from the state reached: a lesson
// when one may start, else a review (plan 51).
export function firstDay(learner: Learner = createLearner()): SessionRun[] {
  const runs = [learner.session({ kind: "lesson" })];
  for (let n = 0; n < 2; n++) {
    learner.wait(KEEP_GOING_MS);
    const ls = lessonStatus(
      FIRST_DAY_CONTENT,
      learner.progress(),
      learner.nowMs(),
      FIRST_DAY_OFFSET,
    );
    runs.push(learner.session({ kind: ls.ok ? "lesson" : "review" }));
  }
  return runs;
}

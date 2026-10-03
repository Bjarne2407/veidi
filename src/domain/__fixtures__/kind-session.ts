// Plan 51: one session of a kind, played the way SessionController (src/client)
// does it: planNext, the events the controller records for the activity,
// folded in with apply, then the time slice up to the move on. Unlike the
// first-day learner, chosen answers are wrong and the learner may leave early.
import type { Activity, CardActivity } from "@/contracts/activity";
import type { Content, Item } from "@/contracts/content";
import { type AnswerMode, eventSchema, type ProgressEvent } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { answersFor, grade, msPerChar, ratingFor } from "@/domain/grading";
import { newSession, planNext, type Session, type SessionKind } from "@/domain/planner";
import { apply } from "@/domain/reducer";

const ANSWER_MS = 4_000;
const INTRO_MS = 47_000;
const SOUND_PICKS = 6;
const PICK_MS = 3_000;
const DIALOGUE_MS = 60_000;
// A session that plans this many activities is a bug, not a long session.
const MAX_MOVES = 500;

export interface KindMove {
  atMs: number;
  kind: Activity["kind"];
  // Card id, lesson id, sound tag or dialogue id.
  ref: string;
  mode?: AnswerMode;
  isExtra?: boolean;
}

export interface KindRun {
  moves: KindMove[];
  // The session value the planner returned last.
  session: Session;
  progress: ProgressState;
  endMs: number;
  // The planner returned no activity (not left early).
  ended: boolean;
}

export interface KindRunOptions {
  content: Content;
  progress: ProgressState;
  startMs: number;
  offsetMin: number;
  kind: SessionKind;
  // Whether the nth answer of the session (from 0) to card `id` is wrong.
  isWrong?: (n: number, id: string) => boolean;
  // Leave after this many answers, as the learner closing the session.
  leaveAfter?: number;
}

const topicOf = (item: Item): string | null => item.tags.find((t) => t.startsWith("t:")) ?? null;

const refOf = (a: Activity): string =>
  a.kind === "card"
    ? a.id
    : a.kind === "lesson"
      ? a.lesson.id
      : a.kind === "sound"
        ? a.tag
        : a.dialogue.id;

// What the learner and its controller hold between moves.
interface Run {
  readonly o: KindRunOptions;
  readonly items: ReadonlyMap<string, Item>;
  progress: ProgressState;
  session: Session;
  nowMs: number;
  sliceStartMs: number;
  // The next event id: FSRS fuzz seeds, numbered from the start second so a run is the same every time.
  seq: number;
}

function log(run: Run, kind: ProgressEvent["kind"], ref: string, data: object): void {
  const id = `01924a3b-2c1d-7000-8abc-${(run.seq++).toString(16).padStart(12, "0")}`;
  const { offsetMin } = run.o;
  const event = eventSchema.parse({ id, at: run.nowMs, offsetMin, kind, ref, data });
  run.progress = apply(run.progress, event, run.o.content);
}

function answerCard(run: Run, a: CardActivity): void {
  const item = run.items.get(a.id);
  const card = run.progress.cards[a.id];
  if (!item || !card) throw new Error(`card not introduced: ${a.id}`);
  run.nowMs += ANSWER_MS;
  const wrong = run.o.isWrong?.(run.session.answers, a.id) ?? false;
  const answer = wrong ? "kraaks" : (answersFor(item, a.mode)[0] ?? item.et);
  const result = grade(answer, item, a.mode);
  const rating = ratingFor({
    result,
    mode: a.mode,
    card,
    msPerChar: msPerChar(ANSWER_MS, answer),
    speedMsPerChar: run.progress.speedMsPerChar,
  });
  log(run, "answer", a.id, { mode: a.mode, result, rating, ms: ANSWER_MS, answer });
  run.session = {
    ...run.session,
    seen: new Set(run.session.seen).add(a.id),
    answers: run.session.answers + 1,
    lastTopic: topicOf(item),
  };
}

// The activity done, then the controller's advance: close the time slice.
function play(run: Run, a: Activity): void {
  const { session } = run;
  if (a.kind === "card") answerCard(run, a);
  else if (a.kind === "lesson") {
    run.nowMs += INTRO_MS;
    log(run, "lesson", a.lesson.id, {});
    run.session = { ...session, lessons: [...session.lessons, a.lesson.id] };
  } else if (a.kind === "sound") {
    for (let n = 0; n < SOUND_PICKS; n++) {
      run.nowMs += PICK_MS;
      log(run, "sound", a.tag, { isCorrect: true });
    }
    run.session = { ...session, soundDone: new Set(session.soundDone).add(a.tag) };
  } else {
    run.nowMs += DIALOGUE_MS;
    // The event needs of > 0; fixture dialogues may have no question.
    const of = Math.max(1, a.dialogue.questions.length);
    log(run, "dialogue", a.dialogue.id, { score: of, of });
    run.session = { ...session, dialoguesDone: new Set(session.dialoguesDone).add(a.dialogue.id) };
  }
  const ms = run.nowMs - run.sliceStartMs;
  run.sliceStartMs = run.nowMs;
  if (ms > 0) log(run, "time", "session", { ms });
}

export function runKind(o: KindRunOptions): KindRun {
  const run: Run = {
    o,
    items: new Map(
      o.content.units.flatMap((u) =>
        u.lessons.flatMap((l) => l.items.map((i) => [i.id, i] as const)),
      ),
    ),
    progress: o.progress,
    session: newSession(o.startMs, o.kind),
    nowMs: o.startMs,
    sliceStartMs: o.startMs,
    seq: Math.floor(o.startMs / 1000) * 1000,
  };
  const moves: KindMove[] = [];
  const result = (ended: boolean): KindRun => {
    const { session, progress, nowMs: endMs } = run;
    return { moves, session, progress, endMs, ended };
  };
  for (;;) {
    if (moves.length >= MAX_MOVES) throw new Error(`no end after ${MAX_MOVES} moves`);
    if (o.leaveAfter !== undefined && run.session.answers >= o.leaveAfter) return result(false);
    const plan = planNext(o.content, run.progress, run.session, run.nowMs, o.offsetMin);
    run.session = plan.session;
    const a = plan.activity;
    if (!a) return result(true);
    const extra = a.kind === "card" ? { mode: a.mode, isExtra: a.isExtra } : {};
    moves.push({ atMs: run.nowMs, kind: a.kind, ref: refOf(a), ...extra });
    play(run, a);
  }
}

// The session controller: plain TS, no React. It holds the session value and a
// local copy of the progress state, asks the planner for the next activity,
// grades answers and records events. The UI (or a thin hook) calls one method
// per user action and renders `current()`.
//
// Fresh state: useProgress applies a recorded event to React state
// asynchronously, so the controller folds each event that `record` returns into
// its own copy with the domain reducer. The next planNext therefore always sees
// the answer just given. The copy starts from the state passed in (the loaded
// progress) and is never re-read from React during a session.
//
// Time: practice time is logged as `time` events in slices. A slice runs from
// the previous mark (session start, or the last advance) to the moment the
// learner moves on, so slices never overlap. Each slice is capped by the kind
// of activity it closes (a card 60 s, anything longer 180 s), so their sum is
// the practised time, not the elapsed time: an idle tab must not count as
// practice (decision P5, 2026-10-02). A card slice that held a phrase group's
// screen first (`markShown`) gets the longer cap. The mark still moves to the move itself,
// so the capped-off idle time is dropped, not carried into the next slice.
// Zero-length slices are skipped (the contract needs ms > 0). `end()` flushes the open slice when the learner
// quits early.
//
// A unit test (plan 57) grades each answer as any card. A gate test records it
// as an answer event; a test-out records none, its cards don't exist yet. The
// last answer records the `test` event with what was asked, almost and missed;
// a test left before it records no `test` event, so it is no attempt (P19).
import type { Kannel } from "@/client/sound";
import type {
  Activity,
  CardActivity,
  DialogueActivity,
  LessonActivity,
  SoundActivity,
} from "@/contracts/activity";
import type { Content, Item } from "@/contracts/content";
import type { AnswerResult, ProgressEvent, Rating, UnitTestEvent } from "@/contracts/events";
import { RATING } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { grade, msPerChar, ratingFor } from "@/domain/grading";
import { newSession, planNext, type Session, type SessionKind } from "@/domain/planner";
import { apply } from "@/domain/reducer";

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type EventInput = DistributiveOmit<ProgressEvent, "id" | "at" | "offsetMin">;

/** What the learner sees feedback for; step 5 hangs sound and the penguin on it. */
export interface AnswerFeedback {
  kind: "card" | "sound";
  isCorrect: boolean;
}

export interface SessionControllerOptions {
  content: Content;
  /** The loaded progress; the controller keeps its own copy from here on. */
  progress: ProgressState;
  /** The session's kind (plan 51): the route or "keep going" decides it. */
  kind: SessionKind;
  /** useProgress().record: stamps and stores the event, returns it. */
  record: (input: EventInput) => ProgressEvent;
  now: () => number;
  /** The device's UTC offset in minutes now: `0 - new Date(now()).getTimezoneOffset()` (A15). */
  offsetMin: () => number;
  onFeedback?: (feedback: AnswerFeedback) => void;
  /** The kannel: each answer plays the next note up, a wrong one the low D and a reset. */
  kannel?: Pick<Kannel, "playAnswer" | "resetRun">;
  /** Whether the session may use listening exercises: the device setting, read when it starts. Default on. */
  listening?: boolean;
  /** "Can't listen now" turned listening off: the caller saves the device setting. */
  onListeningOff?: () => void;
}

export interface CardOutcome {
  result: AnswerResult;
  rating: Rating;
  ms: number;
  /** The graded item, for the answer sheet. */
  item: Item;
}

export interface SessionController {
  /** The activity on screen; null once the session is over (summary). */
  current: () => Activity | null;
  isDone: () => boolean;
  session: () => Session;
  progress: () => ProgressState;
  /** The events this session recorded so far, oldest first (for the summary's totals). */
  events: () => readonly ProgressEvent[];
  /** Grades a typed or built answer to the current card, records it. Call next() to move on. */
  answerCard: (answer: string) => CardOutcome;
  /** "I don't know" on the current card: an ordinary wrong answer, with no `answer`. */
  dontKnow: () => CardOutcome;
  /**
   * "Can't listen now": turns listening off for the rest of the session and tells `onListeningOff`.
   * Logs nothing and does not move on; call next() once the learner has seen the sheet. The
   * skipped card stays due, and in a test it is asked again, as a typed question.
   */
  cantListen: () => void;
  /** Records one pick of the current sound drill. */
  pickSound: (isCorrect: boolean) => void;
  /** Records the lesson event, so its items become cards, then moves on. */
  completeLesson: () => void;
  completeSound: () => void;
  completeDialogue: (score: number) => void;
  /**
   * The card appeared after its phrase group's screen: answer time counts from now, and the open
   * slice gets the long cap.
   */
  markShown: () => void;
  /** Moves on from the card just answered (or skips it). */
  next: () => void;
  /** Ends the session now, e.g. the learner quit: logs the open time slice. */
  end: () => void;
}

function itemIndex(content: Content): Map<string, Item> {
  const items = new Map<string, Item>();
  for (const unit of content.units) {
    for (const lesson of unit.lessons) for (const item of lesson.items) items.set(item.id, item);
  }
  return items;
}

const CARD_SLICE_CAP_MS = 60_000;
const LONG_SLICE_CAP_MS = 180_000;
const SLICE_CAP_MS: Record<Activity["kind"], number> = {
  card: CARD_SLICE_CAP_MS,
  lesson: LONG_SLICE_CAP_MS,
  sound: LONG_SLICE_CAP_MS,
  dialogue: LONG_SLICE_CAP_MS,
};

const topicOf = (item: Item): string | null => item.tags.find((t) => t.startsWith("t:")) ?? null;

// What ratingFor reads off a card, for a test-out's answer to an item with no
// card yet: rated as a new card would be. Nothing records the rating.
const NO_CARD = { state: "learning", reps: 0, hasFallenBack: false } as const;

class Controller implements SessionController {
  private readonly items: Map<string, Item>;
  private state: ProgressState;
  private sess: Session;
  private act: Activity | null = null;
  private over = false;
  private readonly logged: ProgressEvent[] = [];
  // Start of the open time slice, and of the prompt on screen.
  private sliceStartMs: number;
  private shownAtMs: number;
  // The open slice held a group's screen before its card; cleared when the slice is flushed.
  private heldGroup = false;
  // A test's results so far, by item id, in the order asked.
  private readonly results = new Map<string, AnswerResult>();

  constructor(private readonly o: SessionControllerOptions) {
    this.items = itemIndex(o.content);
    this.state = o.progress;
    this.sess = newSession(o.now(), o.kind, { listening: o.listening ?? true });
    this.sliceStartMs = this.sess.startMs;
    this.shownAtMs = this.sess.startMs;
    o.kannel?.resetRun();
    this.plan();
  }

  current = (): Activity | null => this.act;
  isDone = (): boolean => this.over;
  session = (): Session => this.sess;
  progress = (): ProgressState => this.state;
  events = (): readonly ProgressEvent[] => this.logged;
  next = (): void => {
    this.advance();
  };
  markShown = (): void => {
    this.shownAtMs = this.o.now();
    this.heldGroup = true;
  };

  private log(input: EventInput): void {
    const event = this.o.record(input);
    this.logged.push(event);
    this.state = apply(this.state, event, this.o.content);
  }

  private flushTime(): void {
    const at = this.o.now();
    // this.act is still the activity being closed. Null should not happen
    // before the end; fall back to the card cap, the stricter one.
    const cap = this.heldGroup
      ? LONG_SLICE_CAP_MS
      : this.act
        ? SLICE_CAP_MS[this.act.kind]
        : CARD_SLICE_CAP_MS;
    this.heldGroup = false;
    const ms = Math.min(Math.round(at - this.sliceStartMs), cap);
    this.sliceStartMs = at;
    if (ms > 0) this.log({ kind: "time", ref: "session", data: { ms } });
  }

  private plan(): void {
    const at = this.o.now();
    const next = planNext(this.o.content, this.state, this.sess, at, this.o.offsetMin());
    this.sess = next.session;
    this.act = next.activity;
    this.over = next.activity === null;
    this.shownAtMs = at;
  }

  // Slice closed, then the next activity.
  private advance(): void {
    if (this.over) return;
    this.flushTime();
    this.plan();
  }

  private patch(patch: Partial<Session>): void {
    this.sess = { ...this.sess, ...patch };
  }

  private card(): CardActivity {
    if (this.act?.kind === "card") return this.act;
    throw new Error("no card on screen");
  }

  private lesson(): LessonActivity {
    if (this.act?.kind === "lesson") return this.act;
    throw new Error("no lesson on screen");
  }

  private sound(): SoundActivity {
    if (this.act?.kind === "sound") return this.act;
    throw new Error("no sound drill on screen");
  }

  private dialogue(): DialogueActivity {
    if (this.act?.kind === "dialogue") return this.act;
    throw new Error("no dialogue on screen");
  }

  answerCard(answer: string): CardOutcome {
    const { card, item, cardState, ms } = this.answering();
    const result = grade(answer, item, card.mode);
    const rating = ratingFor({
      result,
      mode: card.mode,
      card: cardState ?? NO_CARD,
      msPerChar: msPerChar(ms, answer),
      speedMsPerChar: this.state.speedMsPerChar,
    });
    return this.settle(card, item, { result, rating, ms, answer });
  }

  dontKnow(): CardOutcome {
    const { card, item, ms } = this.answering();
    return this.settle(card, item, { result: "wrong", rating: RATING.again, ms });
  }

  cantListen(): void {
    this.patch({ listening: false });
    this.o.onListeningOff?.();
  }

  // The card on screen, its item and what it took to answer.
  private answering() {
    const card = this.card();
    const item = this.items.get(card.id);
    const cardState = this.state.cards[card.id];
    const { kind } = this.sess;
    if (!item || (!cardState && !(kind.kind === "test" && kind.mode === "out"))) {
      throw new Error(`answer to a card that is not introduced: ${card.id}`);
    }
    const ms = Math.max(0, Math.round(this.o.now() - this.shownAtMs));
    return { card, item, cardState, ms };
  }

  // Records the answer (a test-out has no card yet, so none), counts it, plays the note.
  private settle(
    card: CardActivity,
    item: Item,
    { result, rating, ms, answer }: Omit<CardOutcome, "item"> & { answer?: string },
  ): CardOutcome {
    const { kind } = this.sess;
    if (!(kind.kind === "test" && kind.mode === "out")) {
      const data = { mode: card.mode, result, rating, ms };
      this.log({
        kind: "answer",
        ref: card.id,
        data: answer === undefined ? data : { ...data, answer },
      });
    }
    this.patch({
      seen: new Set(this.sess.seen).add(card.id),
      answers: this.sess.answers + 1,
      lastTopic: topicOf(item),
    });
    this.o.kannel?.playAnswer(result === "ok" ? "right" : result);
    this.o.onFeedback?.({ kind: "card", isCorrect: result !== "wrong" });
    this.testAnswered(card.id, result);
    return { result, rating, ms, item };
  }

  // In a test, keeps the result; the last question's answer records the test.
  private testAnswered(id: string, result: AnswerResult): void {
    const { kind, questions } = this.sess;
    // The first answer to a question counts; the test is recorded once.
    if (kind.kind !== "test" || this.results.has(id) || !questions?.some((q) => q.id === id)) {
      return;
    }
    this.results.set(id, result);
    if (this.results.size < questions.length) return;
    const asked = [...this.results.keys()];
    const having = (r: AnswerResult) => asked.filter((q) => this.results.get(q) === r);
    const data: UnitTestEvent["data"] = {
      unit: kind.unit,
      mode: kind.mode,
      asked,
      almost: having("almost"),
      missed: having("wrong"),
    };
    this.log({ kind: "test", ref: "unit", data });
  }

  pickSound(isCorrect: boolean): void {
    this.log({ kind: "sound", ref: this.sound().tag, data: { isCorrect } });
    this.o.kannel?.playAnswer(isCorrect ? "right" : "wrong");
    this.o.onFeedback?.({ kind: "sound", isCorrect });
  }

  completeLesson(): void {
    const { lesson } = this.lesson();
    this.log({ kind: "lesson", ref: lesson.id, data: {} });
    this.patch({ lessons: [...this.sess.lessons, lesson.id] });
    this.advance();
  }

  completeSound(): void {
    this.patch({ soundDone: new Set(this.sess.soundDone).add(this.sound().tag) });
    this.advance();
  }

  completeDialogue(score: number): void {
    const { dialogue } = this.dialogue();
    const of = dialogue.questions.length;
    this.log({ kind: "dialogue", ref: dialogue.id, data: { score: Math.min(score, of), of } });
    this.patch({ dialoguesDone: new Set(this.sess.dialoguesDone).add(dialogue.id) });
    this.advance();
  }

  end(): void {
    if (this.over) return;
    this.flushTime();
    this.act = null;
    this.over = true;
  }
}

export function createSessionController(options: SessionControllerOptions): SessionController {
  return new Controller(options);
}

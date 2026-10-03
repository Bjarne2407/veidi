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
import type { Kannel } from "@/client/sound";
import type {
  Activity,
  CardActivity,
  DialogueActivity,
  LessonActivity,
  SoundActivity,
} from "@/contracts/activity";
import type { SESSION_MINUTES } from "@/contracts/api";
import type { Content, Item } from "@/contracts/content";
import type { AnswerMode, AnswerResult, ProgressEvent, Rating } from "@/contracts/events";
import type { ProgressState } from "@/contracts/progress";
import { grade, msPerChar, ratingFor } from "@/domain/grading";
import { newSession, planNext, type Session, type SessionKind } from "@/domain/planner";
import { apply } from "@/domain/reducer";
import { lessonStatus } from "@/domain/stats";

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
  /** The session's kind; without one, a review when cards are due, else the next lesson if one may start. */
  kind?: SessionKind;
  /** Unread: sessions have no minutes since plan 51 (P5). Its callers drop it with step 2. */
  minutes?: (typeof SESSION_MINUTES)[number] | null;
  /** useProgress().record: stamps and stores the event, returns it. */
  record: (input: EventInput) => ProgressEvent;
  now: () => number;
  /** The device's UTC offset in minutes now: `0 - new Date(now()).getTimezoneOffset()` (A15). */
  offsetMin: () => number;
  onFeedback?: (feedback: AnswerFeedback) => void;
  /** The kannel: each answer plays the next note up, a wrong one the low D and a reset. */
  kannel?: Pick<Kannel, "playAnswer" | "resetRun">;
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

  constructor(private readonly o: SessionControllerOptions) {
    this.items = itemIndex(o.content);
    this.state = o.progress;
    this.sess = newSession(o.now(), o.kind ?? this.defaultKind());
    this.sliceStartMs = this.sess.startMs;
    this.shownAtMs = this.sess.startMs;
    o.kannel?.resetRun();
    this.plan();
  }

  // Until the caller passes a kind (plan 51 step 2): due cards first, as the
  // planner did before kinds, then the next lesson if one may start.
  private defaultKind(): SessionKind {
    const { content, progress } = this.o;
    const [at, offsetMin] = [this.o.now(), this.o.offsetMin()];
    const review = newSession(at, { kind: "review" });
    const first = planNext(content, progress, review, at, offsetMin).activity;
    if (first?.kind === "card" && !first.isExtra) return review.kind;
    return { kind: lessonStatus(content, progress, at, offsetMin).ok ? "lesson" : "review" };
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
    const card = this.card();
    const item = this.items.get(card.id);
    const cardState = this.state.cards[card.id];
    if (!item || !cardState) throw new Error(`answer to a card that is not introduced: ${card.id}`);
    const mode: AnswerMode = card.mode;
    const ms = Math.max(0, Math.round(this.o.now() - this.shownAtMs));
    const result = grade(answer, item, mode);
    const rating = ratingFor({
      result,
      mode,
      card: cardState,
      msPerChar: msPerChar(ms, answer),
      speedMsPerChar: this.state.speedMsPerChar,
    });
    this.log({ kind: "answer", ref: card.id, data: { mode, result, rating, ms, answer } });
    this.patch({
      seen: new Set(this.sess.seen).add(card.id),
      answers: this.sess.answers + 1,
      lastTopic: topicOf(item),
    });
    this.o.kannel?.playAnswer(result === "ok" ? "right" : result);
    this.o.onFeedback?.({ kind: "card", isCorrect: result !== "wrong" });
    return { result, rating, ms, item };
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

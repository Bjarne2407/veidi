// Replays the progress event log into ProgressState. Replaces the old
// model.mjs record* functions (introduceLesson, recordAnswer, …). apply never
// mutates its input: every change returns new objects along the changed path.
// Day keys come from each event's own at and offsetMin (decision A15).
import type { Content, Dialogue, Item, Lesson } from "@/contracts/content";
import type {
  AnswerEvent,
  AnswerMode,
  AnswerResult,
  DialogueEvent,
  LessonEvent,
  ProgressEvent,
  SoundEvent,
} from "@/contracts/events";
import { RATING } from "@/contracts/events";
import type { CardState, DayKey, DayState, ProgressState } from "@/contracts/progress";
import {
  ANSWER_MS_WINDOW,
  MAX_LAST_WRONG_ANSWERS,
  SPEED_WINDOW,
  TILE_CORRECT_TO_TYPING,
  TILE_CORRECT_TO_TYPING_AFTER_FALLBACK,
  TYPED_WRONG_TO_TILES,
} from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import { msPerChar, SCORE } from "@/domain/grading";
import { newCard, review } from "@/domain/srs";

// Weight of the newest answer in a tag's running accuracy.
const TAG_ALPHA = 0.15;

interface Index {
  items: Map<string, Item>;
  lessons: Map<string, Lesson>;
  dialogues: Map<string, Dialogue>;
  tags: Set<string>;
}

// Replay calls apply thousands of times with the same content, so index it once.
const indexes = new WeakMap<Content, Index>();

function indexOf(content: Content): Index {
  let index = indexes.get(content);
  if (!index) {
    index = {
      items: new Map(),
      lessons: new Map(),
      dialogues: new Map(),
      tags: new Set(Object.keys(content.tags)),
    };
    for (const unit of content.units) {
      for (const lesson of unit.lessons) {
        index.lessons.set(lesson.id, lesson);
        for (const item of lesson.items) index.items.set(item.id, item);
      }
      if (unit.dialogue) index.dialogues.set(unit.dialogue.id, unit.dialogue);
    }
    indexes.set(content, index);
  }
  return index;
}

export function emptyState(): ProgressState {
  return {
    cards: {},
    tags: {},
    days: {},
    speedMsPerChar: [],
    recentAnswerMs: [],
    lessons: {},
    dialogues: {},
  };
}

// The days record with n added to one counter of one day.
function bumpDay(
  days: ProgressState["days"],
  key: DayKey,
  field: keyof DayState,
  n: number,
): ProgressState["days"] {
  const day = days[key] ?? { practiceMs: 0, reviews: 0, correct: 0, fresh: 0 };
  return { ...days, [key]: { ...day, [field]: day[field] + n } };
}

// A card for an item just introduced: due right away, typed with tiles first.
function introducedCard(atMs: number): CardState {
  return {
    ...newCard(),
    dueAtMs: atMs,
    reps: 0,
    lapses: 0,
    introducedAtMs: atMs,
    inputMode: "tiles",
    tileCorrect: 0,
    typedWrongStreak: 0,
    hasFallenBack: false,
    lastWrongAnswers: [],
  };
}

// Its items become cards (existing cards stay as they are), and the lesson
// counts as introduced on this event's day.
function applyLesson(state: ProgressState, event: LessonEvent, index: Index): ProgressState {
  const lesson = index.lessons.get(event.ref);
  if (!lesson) return state;
  const items = lesson.items.filter((item) => !item.removed);
  const cards = { ...state.cards };
  for (const item of items) cards[item.id] ??= introducedCard(event.at);
  const key = dayKey(event.at, event.offsetMin);
  return {
    ...state,
    cards,
    lessons: { ...state.lessons, [lesson.id]: key },
    days: bumpDay(state.days, key, "fresh", items.length),
  };
}

// xs with x appended, keeping the newest size entries.
function pushWindow<T>(xs: readonly T[], x: T, size: number): T[] {
  return xs.length < size ? [...xs, x] : [...xs.slice(xs.length - size + 1), x];
}

// The tags record with one answer's score folded into each named tag.
function bumpTags(
  tags: ProgressState["tags"],
  names: readonly string[],
  score: number,
): ProgressState["tags"] {
  const next = { ...tags };
  for (const name of names) {
    const tag = next[name];
    next[name] = tag
      ? { accuracy: (1 - TAG_ALPHA) * tag.accuracy + TAG_ALPHA * score, count: tag.count + 1 }
      : { accuracy: score, count: 1 };
  }
  return next;
}

type InputFields = Pick<
  CardState,
  "inputMode" | "tileCorrect" | "typedWrongStreak" | "hasFallenBack"
>;

// Tiles ↔ typing (docs/standards.md). Only an answer in the card's current
// input mode moves it; a typo neither counts nor resets the wrong streak.
function nextInput(card: CardState, mode: AnswerMode, result: AnswerResult): InputFields {
  const { inputMode, tileCorrect, typedWrongStreak, hasFallenBack } = card;
  const same: InputFields = { inputMode, tileCorrect, typedWrongStreak, hasFallenBack };
  if (mode === "tiles") {
    if (inputMode !== "tiles" || result === "wrong") return same;
    const needed = hasFallenBack ? TILE_CORRECT_TO_TYPING_AFTER_FALLBACK : TILE_CORRECT_TO_TYPING;
    return tileCorrect + 1 >= needed
      ? { inputMode: "typing", tileCorrect: 0, typedWrongStreak: 0, hasFallenBack }
      : { ...same, tileCorrect: tileCorrect + 1 };
  }
  if (inputMode !== "typing" || result === "almost") return same;
  if (result === "ok") return { ...same, typedWrongStreak: 0 };
  return typedWrongStreak + 1 >= TYPED_WRONG_TO_TILES
    ? { inputMode: "tiles", tileCorrect: 0, typedWrongStreak: 0, hasFallenBack: true }
    : { ...same, typedWrongStreak: typedWrongStreak + 1 };
}

// The card after an answer with the stored rating; never grades again.
function answeredCard(prev: CardState, event: AnswerEvent): CardState {
  const { mode, result, rating, answer } = event.data;
  return {
    ...prev,
    ...review(prev, rating, event.at, event.offsetMin, event.id),
    reps: prev.reps + 1,
    lapses: prev.lapses + (rating === RATING.again && prev.state === "review" ? 1 : 0),
    ...nextInput(prev, mode, result),
    lastWrongAnswers:
      result === "wrong" && answer !== undefined
        ? pushWindow(prev.lastWrongAnswers, answer, MAX_LAST_WRONG_ANSWERS)
        : prev.lastWrongAnswers,
  };
}

// An answer on an introduced card: schedule it, then update tags, the day and
// the speed and answer-time windows.
function applyAnswer(state: ProgressState, event: AnswerEvent, index: Index): ProgressState {
  const item = index.items.get(event.ref);
  const prev = state.cards[event.ref];
  if (!item || item.removed || !prev) return state;
  const { mode, result, ms, answer } = event.data;
  const key = dayKey(event.at, event.offsetMin);
  const reviewed = bumpDay(state.days, key, "reviews", 1);
  return {
    ...state,
    cards: { ...state.cards, [event.ref]: answeredCard(prev, event) },
    tags: bumpTags(state.tags, [...item.tags, `m:${mode}`], SCORE[result]),
    days: result === "wrong" ? reviewed : bumpDay(reviewed, key, "correct", 1),
    speedMsPerChar:
      result === "ok" && mode === "produce"
        ? pushWindow(state.speedMsPerChar, Math.round(msPerChar(ms, answer)), SPEED_WINDOW)
        : state.speedMsPerChar,
    recentAnswerMs: pushWindow(state.recentAnswerMs, ms, ANSWER_MS_WINDOW),
  };
}

// A sound pick folds into its s: tag, which the content must still label.
function applySound(state: ProgressState, event: SoundEvent, index: Index): ProgressState {
  if (!index.tags.has(event.ref)) return state;
  return { ...state, tags: bumpTags(state.tags, [event.ref], event.data.isCorrect ? 1 : 0) };
}

// A finished dialogue quiz replaces any earlier result for that dialogue.
function applyDialogue(state: ProgressState, event: DialogueEvent, index: Index): ProgressState {
  if (!index.dialogues.has(event.ref)) return state;
  const { score, of } = event.data;
  const day = dayKey(event.at, event.offsetMin);
  return { ...state, dialogues: { ...state.dialogues, [event.ref]: { day, score, of } } };
}

// "Replay skips events for removed items" (docs/architecture.md): an event
// whose ref is missing from the content, or an item marked removed, returns
// the state unchanged. Each apply* checks its own ref; time has none.
export function apply(state: ProgressState, event: ProgressEvent, content: Content): ProgressState {
  const index = indexOf(content);
  switch (event.kind) {
    case "lesson": {
      return applyLesson(state, event, index);
    }
    case "answer": {
      return applyAnswer(state, event, index);
    }
    case "sound": {
      return applySound(state, event, index);
    }
    case "dialogue": {
      return applyDialogue(state, event, index);
    }
    case "time": {
      const key = dayKey(event.at, event.offsetMin);
      return { ...state, days: bumpDay(state.days, key, "practiceMs", event.data.ms) };
    }
  }
}

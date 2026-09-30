// Replays the progress event log into ProgressState. Replaces the old
// model.mjs record* functions (introduceLesson, recordAnswer, …). apply never
// mutates its input: every change returns new objects along the changed path.
// Day keys come from each event's own at and offsetMin (decision A15).
import type { Content, Dialogue, Item, Lesson } from "@/contracts/content";
import type { LessonEvent, ProgressEvent } from "@/contracts/events";
import type { CardState, DayKey, DayState, ProgressState } from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import { newCard } from "@/domain/srs";

interface Index {
  items: Map<string, Item>;
  lessons: Map<string, Lesson>;
  dialogues: Map<string, Dialogue>;
}

// Replay calls apply thousands of times with the same content, so index it once.
const indexes = new WeakMap<Content, Index>();

function indexOf(content: Content): Index {
  let index = indexes.get(content);
  if (!index) {
    index = { items: new Map(), lessons: new Map(), dialogues: new Map() };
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

export function apply(state: ProgressState, event: ProgressEvent, content: Content): ProgressState {
  const index = indexOf(content);
  switch (event.kind) {
    case "lesson": {
      return applyLesson(state, event, index);
    }
    // TODO(05): answer events (step 3), sound, dialogue and time (step 4).
    case "answer":
    case "sound":
    case "dialogue":
    case "time": {
      return state;
    }
  }
}

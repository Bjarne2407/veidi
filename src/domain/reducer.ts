// Replays the progress event log into ProgressState. Replaces the old
// model.mjs record* functions (introduceLesson, recordAnswer, …). apply never
// mutates its input: every change returns new objects along the changed path.
// replay builds its own state from scratch, so it lets the same code edit that
// state's records in place instead of copying hundreds of cards per event.
// Day keys come from each event's own at and offsetMin (decision A15).
import type { Content, Dialogue, Item, Lesson, Unit } from "@/contracts/content";
import type {
  AnswerEvent,
  AnswerMode,
  AnswerResult,
  DialogueEvent,
  LessonEvent,
  ProgressEvent,
  SoundEvent,
  UnitTestEvent,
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
import { dayKey, dayNumber } from "@/domain/days";
import { msPerChar, SCORE } from "@/domain/grading";
import { newCard, review } from "@/domain/srs";
import { testScore } from "@/domain/unit-test";

// Weight of the newest answer in a tag's running accuracy.
const TAG_ALPHA = 0.15;

interface Index {
  items: Map<string, Item>;
  lessons: Map<string, Lesson>;
  dialogues: Map<string, Dialogue>;
  units: Map<number, Unit>;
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
      units: new Map(),
      tags: new Set(Object.keys(content.tags)),
    };
    for (const unit of content.units) {
      index.units.set(unit.unit, unit);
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

// How a change gets a record it may write to: apply copies it, replay (which
// owns every record of its state) takes it as it is.
type Own = <V>(record: Record<string, V>) => Record<string, V>;
const copy: Own = (record) => ({ ...record });
const inPlace: Own = (record) => record;

export function emptyState(): ProgressState {
  return {
    cards: {},
    tags: {},
    days: {},
    speedMsPerChar: [],
    recentAnswerMs: [],
    lessons: {},
    dialogues: {},
    tests: {},
  };
}

// The days record with n added to one counter of one day.
function bumpDay(
  days: ProgressState["days"],
  key: DayKey,
  field: keyof DayState,
  n: number,
  own: Own,
): ProgressState["days"] {
  const day = days[key] ?? { practiceMs: 0, reviews: 0, correct: 0, fresh: 0 };
  const next = own(days);
  next[key] = { ...day, [field]: day[field] + n };
  return next;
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

// Its items become cards (existing cards stay as they are). Only the cards
// this event creates count as fresh on its day, and the lesson keeps the day
// it was first introduced, so a re-intro (another device, the next day)
// counts nothing twice.
function applyLesson(
  state: ProgressState,
  event: LessonEvent,
  index: Index,
  own: Own,
): ProgressState {
  const lesson = index.lessons.get(event.ref);
  if (!lesson) return state;
  const cards = own(state.cards);
  let fresh = 0;
  for (const item of lesson.items) {
    if (item.removed || cards[item.id]) continue;
    cards[item.id] = introducedCard(event.at);
    fresh += 1;
  }
  const key = dayKey(event.at, event.offsetMin);
  const lessons = own(state.lessons);
  lessons[lesson.id] ??= key;
  const days = fresh > 0 ? bumpDay(state.days, key, "fresh", fresh, own) : state.days;
  return { ...state, cards, lessons, days };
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
  own: Own,
): ProgressState["tags"] {
  const next = own(tags);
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
function applyAnswer(
  state: ProgressState,
  event: AnswerEvent,
  index: Index,
  own: Own,
): ProgressState {
  const item = index.items.get(event.ref);
  const prev = state.cards[event.ref];
  if (!item || item.removed || !prev) return state;
  const { mode, result, ms, answer } = event.data;
  const key = dayKey(event.at, event.offsetMin);
  const cards = own(state.cards);
  cards[event.ref] = answeredCard(prev, event);
  const reviewed = bumpDay(state.days, key, "reviews", 1, own);
  return {
    ...state,
    cards,
    tags: bumpTags(state.tags, [...item.tags, `m:${mode}`], SCORE[result], own),
    days: result === "wrong" ? reviewed : bumpDay(reviewed, key, "correct", 1, own),
    speedMsPerChar:
      result === "ok" && mode === "produce"
        ? pushWindow(state.speedMsPerChar, Math.round(msPerChar(ms, answer)), SPEED_WINDOW)
        : state.speedMsPerChar,
    recentAnswerMs: pushWindow(state.recentAnswerMs, ms, ANSWER_MS_WINDOW),
  };
}

// A sound pick folds into its s: tag, which the content must still label.
function applySound(
  state: ProgressState,
  event: SoundEvent,
  index: Index,
  own: Own,
): ProgressState {
  if (!index.tags.has(event.ref)) return state;
  return { ...state, tags: bumpTags(state.tags, [event.ref], event.data.isCorrect ? 1 : 0, own) };
}

// A finished dialogue quiz replaces any earlier result for that dialogue.
function applyDialogue(
  state: ProgressState,
  event: DialogueEvent,
  index: Index,
  own: Own,
): ProgressState {
  if (!index.dialogues.has(event.ref)) return state;
  const { score, of } = event.data;
  const dialogues = own(state.dialogues);
  dialogues[event.ref] = { day: dayKey(event.at, event.offsetMin), score, of };
  return { ...state, dialogues };
}

// "Replay skips events for removed items" (docs/architecture.md): an event
// whose ref is missing from the content, or an item marked removed, returns
// the state unchanged. Each apply* checks its own ref; time has none.
function step(state: ProgressState, event: ProgressEvent, index: Index, own: Own): ProgressState {
  switch (event.kind) {
    case "lesson": {
      return applyLesson(state, event, index, own);
    }
    case "answer": {
      return applyAnswer(state, event, index, own);
    }
    case "sound": {
      return applySound(state, event, index, own);
    }
    case "dialogue": {
      return applyDialogue(state, event, index, own);
    }
    case "time": {
      const key = dayKey(event.at, event.offsetMin);
      return { ...state, days: bumpDay(state.days, key, "practiceMs", event.data.ms, own) };
    }
    case "test": {
      return applyTest(state, event, index, own);
    }
  }
}

const DAY_MS = 86_400_000;
const MINUTE_MS = 60_000;
const ROLLOVER_MS = 4 * 3_600_000;

// The card a passed test-out saves for an item: missed, a typed learning card
// due when the next day starts (4 am at the event's offset); else as if typed
// and rated Easy the first time, seeded per event and item.
function testedOutCard(item: Item, event: UnitTestEvent, missed: boolean): CardState {
  const { at, offsetMin, id } = event;
  const card = { ...introducedCard(at), inputMode: "typing" as const };
  if (missed) {
    const nextDay = dayNumber(dayKey(at, offsetMin)) + 1;
    return { ...card, dueAtMs: nextDay * DAY_MS + ROLLOVER_MS - offsetMin * MINUTE_MS };
  }
  return { ...card, ...review(newCard(), RATING.easy, at, offsetMin, `${id}:${item.id}`), reps: 1 };
}

// A finished unit test, scored from its stored lists on the unit's own live
// items (testScore; never graded again).
// It records the attempt; passed stays true once true. Only a passed test-out
// saves more: the unit's lessons not introduced yet as introduced, and a card
// for each live item that has none; a card already there, missed or not, stays
// as it is (P19). Those cards are not the day's fresh: nothing was taught.
function applyTest(
  state: ProgressState,
  event: UnitTestEvent,
  index: Index,
  own: Own,
): ProgressState {
  const { unit: number, mode, missed } = event.data;
  const unit = index.units.get(number);
  if (!unit) return state;
  const { passed } = testScore(unit, event.data);
  const key = dayKey(event.at, event.offsetMin);
  const was = state.tests[String(number)]?.passed === true;
  const tests = { ...state.tests, [String(number)]: { lastDay: key, passed: passed || was } };
  if (!passed || mode !== "out") return { ...state, tests };
  const wrong = new Set(missed);
  const cards = own(state.cards);
  const lessons = own(state.lessons);
  for (const lesson of unit.lessons) {
    lessons[lesson.id] ??= key;
    for (const item of lesson.items) {
      if (item.removed || cards[item.id]) continue;
      cards[item.id] = testedOutCard(item, event, wrong.has(item.id));
    }
  }
  return { ...state, tests, cards, lessons };
}

// The state after one event; state itself is left as it was.
export function apply(state: ProgressState, event: ProgressEvent, content: Content): ProgressState {
  return step(state, event, indexOf(content), copy);
}

// Events in replay order: by at, then by id. Ids compare by UTF-16 code unit
// (not localeCompare), so the order is the same in every runtime locale.
function byAtThenId(a: ProgressEvent, b: ProgressEvent): number {
  if (a.at !== b.at) return a.at - b.at;
  if (a.id === b.id) return 0;
  return a.id < b.id ? -1 : 1;
}

// The state an event log adds up to, whatever order the events arrive in.
// Sorts a copy, never the input. A client can hold a queued event and the
// same event fetched back from the server, so a repeated id counts once: the
// first copy in (at, id) order wins, even if a copy differs in at or data.
// The fold is apply's own logic, editing records in place: they all start in
// this call's emptyState and nothing else holds them until it returns.
export function replay(events: readonly ProgressEvent[], content: Content): ProgressState {
  const index = indexOf(content);
  const sorted = [...events].sort(byAtThenId);
  let state = emptyState();
  const seen = new Set<string>();
  for (const event of sorted) {
    if (seen.has(event.id)) continue;
    seen.add(event.id);
    state = step(state, event, index, inPlace);
  }
  return state;
}

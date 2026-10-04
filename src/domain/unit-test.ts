// The unit test's sample (decision P19, plan 57): UNIT_TEST_SIZE live phrases
// of one unit, spread evenly over its lessons, earlier lessons first, each
// typed in one of P15's review modes, never tiles. The sample is fixed for a
// unit and a day (4 am rollover), so a retake the next day asks a fresh one.
// The test session's plan lives here too, so the planner only hands it on.
import type { CardActivity } from "@/contracts/activity";
import type { Content, Item, Unit } from "@/contracts/content";
import type { UnitTestEvent } from "@/contracts/events";
import { type ProgressState, UNIT_TEST_PASS, UNIT_TEST_SIZE } from "@/contracts/progress";
import { dayKey } from "@/domain/days";
import { CLOZE_SHARE, DICTATE_SHARE, hashish, type Plan, type Session } from "@/domain/planner";
import { testStatus } from "@/domain/stats";

export type TestQuestion = Pick<CardActivity, "id" | "mode">;

// How many questions each lesson gets: one per lesson in turn, from the first,
// skipping a lesson once all its live items are taken. A 4-lesson unit gets
// 5 each, a 3-lesson unit 7, 7 and 6; a short lesson's shortfall goes to the
// others, and a unit with fewer live items than the test asks all of them.
function shares(sizes: readonly number[]): number[] {
  const taken = sizes.map(() => 0);
  let left = Math.min(
    UNIT_TEST_SIZE,
    sizes.reduce((sum, n) => sum + n, 0),
  );
  for (let round = 0; left > 0; round++) {
    for (const [i, size] of sizes.entries()) {
      if (left > 0 && round < size) {
        taken[i] = round + 1;
        left -= 1;
      }
    }
  }
  return taken;
}

// Progress is not read yet: every live phrase of the unit can be asked, known
// or not. A unit that doesn't exist has no test.
export function unitTest(
  content: Content,
  _progress: ProgressState,
  unit: number,
  nowMs: number,
  offsetMin: number,
): TestQuestion[] {
  const lessons = content.units.find((u) => u.unit === unit)?.lessons ?? [];
  const day = dayKey(nowMs, offsetMin);
  const ranked = lessons.map((lesson) =>
    lesson.items
      .filter((item) => !item.removed)
      .map((item) => ({ item, key: `test:${unit}:${day}:${item.id}` }))
      .map((q) => ({ ...q, rank: hashish(q.key) }))
      .sort((a, b) => a.rank - b.rank),
  );
  const counts = shares(ranked.map((items) => items.length));
  return ranked.flatMap((items, i) => items.slice(0, counts[i]).map(question));
}

// P15's typed shares, as modeFor gives a review card: dictation, the gap when
// the item has one, else the whole phrase. The mode comes from the same key,
// hashed again: the order took the lowest ranks, so reading the mode off the
// rank itself would skew the sample to dictation.
function question({ item, key }: { item: Item; key: string }): TestQuestion {
  const u = hashish(`mode:${key}`);
  if (u < DICTATE_SHARE) return { id: item.id, mode: "dictate" };
  if (u < DICTATE_SHARE + CLOZE_SHARE && item.cloze) return { id: item.id, mode: "cloze" };
  return { id: item.id, mode: "produce" };
}

// A question without listening: dictation becomes the gap if the item has
// one, else the whole phrase, as modeFor does for a review card.
function silent(content: Content, q: TestQuestion): TestQuestion {
  if (q.mode !== "dictate") return q;
  const item = content.units
    .flatMap((u) => u.lessons.flatMap((l) => l.items))
    .find((i) => i.id === q.id);
  return { id: q.id, mode: item?.cloze ? "cloze" : "produce" };
}

// A test session's kind: a gate test after the unit's last lesson, or a
// test-out of any unit not passed, started or not (P19).
export interface TestKind {
  kind: "test";
  unit: number;
  mode: UnitTestEvent["data"]["mode"];
}

// Whether the test may be taken: a gate test once a day while it is the gate,
// a test-out while testStatus opens one (P19).
export function isOffered(
  content: Content,
  progress: ProgressState,
  { unit, mode }: TestKind,
  nowMs: number,
  offsetMin: number,
): boolean {
  const status = testStatus(content, progress, nowMs, offsetMin);
  if (mode === "out") return status.outFor(unit);
  return status.gate?.unit === unit && !status.gate.today;
}

// A test session (plan 57): its first plan decides, at the session's start,
// whether the test is offered and takes the sample; none when it isn't. Later
// plans read only the kept sample and what was shown, so the session's own
// answers never stop it midway, and no clock moves it. The questions in order,
// each once, then nothing: no note drill, no learn-ahead, no extras.
export function planTest(
  content: Content,
  progress: ProgressState,
  start: Session,
  _nowMs: number,
  offsetMin: number,
): Plan {
  const { kind } = start;
  if (kind.kind !== "test") throw new Error(`not a test session: ${kind.kind}`);
  const questions =
    start.questions ??
    (isOffered(content, progress, kind, start.startMs, offsetMin)
      ? unitTest(content, progress, kind.unit, start.startMs, offsetMin)
      : []);
  const session = start.questions === null ? { ...start, questions } : start;
  const next = questions.find((q) => !session.seen.has(q.id));
  // The kept sample may hold dictation; once listening is off it is asked
  // another way, so the sample itself never changes (UX11).
  const asked = next && session.listening ? next : next && silent(content, next);
  return { activity: asked ? { kind: "card", ...asked, isExtra: false } : null, session };
}

// What a finished test came to, from its stored lists (P19 as amended
// 2026-10-04): only the unit's own live phrases count. Each counts 1, half
// when it is in almost, nothing when it is in missed. The event schema keeps
// asked free of repeats and almost and missed inside it. The reducer and the
// result screen both read this, so they agree.
export interface TestScore {
  /** Right answers, an almost counting half: 17.5. */
  score: number;
  /** How many of the unit's live phrases were asked. */
  of: number;
  passed: boolean;
}

export function testScore(
  unit: Unit | undefined,
  { asked, almost, missed }: Pick<UnitTestEvent["data"], "asked" | "almost" | "missed">,
): TestScore {
  const live = new Set(
    unit?.lessons.flatMap((l) => l.items.filter((i) => !i.removed).map((i) => i.id)) ?? [],
  );
  const counted = new Set(asked.filter((id) => live.has(id)));
  const wrong = new Set(missed);
  const typo = new Set(almost);
  let score = 0;
  for (const id of counted) score += wrong.has(id) ? 0 : typo.has(id) ? 0.5 : 1;
  return { score, of: counted.size, passed: score >= UNIT_TEST_PASS };
}

// Whether event a replays after event b: later at, then the larger id.
const isLater = (a: UnitTestEvent, b: UnitTestEvent): boolean =>
  a.at !== b.at ? a.at > b.at : a.id > b.id;

/**
 * Each unit's score from its last passed test, gate or test-out, as testScore
 * gave it, so the score on Progress matches the one on the result screen. Units
 * never passed are left out. The events may come in any order.
 */
export function passedScores(
  content: Content,
  events: readonly UnitTestEvent[],
): Record<number, number> {
  const last = new Map<number, { event: UnitTestEvent; score: number }>();
  for (const event of events) {
    const { unit } = event.data;
    const { score, passed } = testScore(
      content.units.find((u) => u.unit === unit),
      event.data,
    );
    const kept = last.get(unit);
    if (passed && (!kept || isLater(event, kept.event))) last.set(unit, { event, score });
  }
  return Object.fromEntries([...last].map(([unit, { score }]) => [unit, score]));
}

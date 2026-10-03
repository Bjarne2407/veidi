// Pure shaping for the content quality page; the content is passed in so tests can fake it.
import type { ErrorRange, LessonStarts, PhraseErrorRate } from "@/server/admin/content-quality";

export interface LessonList {
  units: readonly { lessons: readonly { id: string; title?: string }[] }[];
}

export interface LessonRowData {
  lessonId: string;
  title: string | null;
  users: number;
  /** Bar width as a whole percent of the first lesson's count. */
  pct: number;
}

// Whole percent, 0 when the denominator is 0.
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
}

// Every lesson of the content in order, 0 where nobody started it.
// Ids that are not in the content are ignored.
export function lessonRows(list: LessonList, starts: LessonStarts[]): LessonRowData[] {
  const counts = new Map(starts.map((s) => [s.lessonId, s.users]));
  const lessons = list.units.flatMap((u) => u.lessons);
  const first = counts.get(lessons[0]?.id ?? "") ?? 0;
  return lessons.map((l) => {
    const users = counts.get(l.id) ?? 0;
    return { lessonId: l.id, title: l.title ?? null, users, pct: percent(users, first) };
  });
}

export interface PhraseRowData extends PhraseErrorRate {
  /** Estonian text; null when the item left the content. */
  et: string | null;
  en: string | null;
  /** "2.3": unit number, then the lesson's place in the unit; null when the item left the content. */
  lesson: string | null;
  /** Whole percent of attempts that were wrong. */
  rate: number;
}

export interface PhraseInfo {
  et: string;
  en: string;
  unit: number;
  lessonPosition: number;
}

export function phraseRows(
  rates: PhraseErrorRate[],
  items: ReadonlyMap<string, PhraseInfo>,
): PhraseRowData[] {
  return rates.map((r) => {
    const item = items.get(r.itemId);
    return {
      ...r,
      et: item?.et ?? null,
      en: item?.en ?? null,
      lesson: item ? `${item.unit}.${item.lessonPosition}` : null,
      rate: percent(r.wrong, r.attempts),
    };
  });
}

// The range the page shows: only "all" widens it, anything else is the last 30 days.
export function parseRange(value: string | string[] | undefined): ErrorRange {
  return value === "all" ? "all" : "30d";
}

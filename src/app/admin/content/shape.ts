// Pure shaping for the content quality page; the content is passed in so tests can fake it.
import type { ReportCategory } from "@/contracts/api";
import type {
  CategoryReports,
  ErrorRange,
  ModeErrorRate,
  PhraseErrorRate,
} from "@/server/admin/content-quality";

// Whole percent, 0 when the denominator is 0.
export function percent(part: number, whole: number): number {
  return whole > 0 ? Math.round((part / whole) * 100) : 0;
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

export interface ModeRowData {
  mode: ModeErrorRate["mode"];
  label: string;
  /** "34%", or "–" for a mode without answers. */
  value: string;
  answers: number;
  /** Bar fill between 0 and 1; 0 for a mode without answers. */
  share: number;
}

// Display order and wording of the exercise modes.
const MODE_LABELS: readonly [ModeErrorRate["mode"], string][] = [
  ["dictate", "Dictation"],
  ["produce", "Typing"],
  ["cloze", "Gap"],
  ["tiles", "Word tiles"],
];

export function modeRows(rates: readonly ModeErrorRate[]): ModeRowData[] {
  const byMode = new Map(rates.map((r) => [r.mode, r]));
  return MODE_LABELS.map(([mode, label]) => {
    const share = byMode.get(mode)?.wrongShare ?? null;
    return {
      mode,
      label,
      value: share === null ? "–" : `${Math.round(share * 100)}%`,
      answers: byMode.get(mode)?.answers ?? 0,
      share: share ?? 0,
    };
  });
}

export interface KindRowData {
  category: ReportCategory;
  label: string;
  reports: number;
  /** Bar fill as a share of the largest count, between 0 and 1. */
  share: number;
}

// The report sheet's order and wording (src/components/report/report-sheet.tsx). The order
// also settles a tie in count.
const KIND_LABELS: readonly [ReportCategory, string][] = [
  ["estonian", "Estonian is wrong"],
  ["translation", "Translation is wrong"],
  ["audio", "Audio sounds wrong"],
  ["bug", "App bug"],
  ["other", "Other"],
];

// All five kinds, most reports first, a tie in the report sheet's order.
export function kindRows(counts: readonly CategoryReports[]): KindRowData[] {
  const byCategory = new Map(counts.map((c) => [c.category, c.reports]));
  const rows = KIND_LABELS.map(([category, label]) => ({
    category,
    label,
    reports: byCategory.get(category) ?? 0,
  }));
  const max = Math.max(0, ...rows.map((r) => r.reports));
  return rows
    .map((r) => ({ ...r, share: max === 0 ? 0 : r.reports / max }))
    .sort((a, b) => b.reports - a.reports);
}

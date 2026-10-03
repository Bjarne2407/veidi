// What the Reports page draws; the server page builds these and sends nothing else to the
// browser (plan 46). Every text is plain text.

export interface ReportCardProps {
  id: string;
  /** The email, "Guest · {invite label}" or "Guest". */
  who: string;
  createdAt: string;
  /** Empty when the reporter wrote none. */
  note: string;
  /** Null when the report has no exercise. */
  exercise: string | null;
  /** Null when nothing was typed. */
  typed: string | null;
  page: string;
  version: string;
}

export interface ReportGroupProps {
  key: string;
  resolved: boolean;
  /** Estonian phrase, the item id, the first note line or the category label. */
  title: string;
  /** True when `title` is the Estonian phrase. */
  isEstonian: boolean;
  /** Under the title; null without a known item. */
  en: string | null;
  /** "Unit {u} · {lesson title}"; null without a known item. */
  where: string | null;
  itemId: string | null;
  /** Path of the item's clip, for step 6's Play audio. */
  audio: string | null;
  /** All time; null without answers. */
  answers: { attempts: number; wrong: number } | null;
  /** Label of the newest report's category. */
  category: string;
  /** Labels of every category in the group. */
  kinds: string[];
  count: number;
  /** The newest report's time. */
  createdAt: string;
  /** The latest resolve time of the group; null while open. */
  resolvedAt: string | null;
  /** Newest first. */
  reports: ReportCardProps[];
}

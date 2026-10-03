interface StreakWeek {
  label: string;
  /** Petals filled that week, 0 to 7. */
  petals: number;
}

export interface StreakView {
  days: number;
  longest: number;
  petalsThisWeek: number;
  /** The last four weeks, oldest first. Labels come from the caller. */
  weeks: readonly StreakWeek[];
}

export interface WeakSkill {
  name: string;
  examples: string;
  /** 0 to 1. The meter width. */
  strength: number;
}

/** One lesson under an open unit. */
export interface LessonView {
  id: string;
  /** The lesson's title from content. */
  title: string;
  /** Introduced: it links to its page. */
  learned: boolean;
}

export interface UnitView {
  number: number;
  name: string;
  state: "done" | "active" | "locked";
  /** Percent, for active units. */
  steadyPct?: number;
  /** Petals, 0 to 7, for active units. */
  petals?: number;
  /** Locked units: what opens them. */
  unlockHint?: string;
  /** The unit's lessons in content order. */
  lessons: readonly LessonView[];
}

export interface ProgressHrefs {
  backHref: string;
  todayHref: string;
  progressHref: string;
  privacyHref: string;
  deleteHref: string;
}

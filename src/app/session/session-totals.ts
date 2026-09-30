import type { Content } from "@/contracts/content";
import type { ProgressEvent } from "@/contracts/events";

const MINUTE_MS = 60_000;

export interface SessionTotals {
  minutes: number;
  reviews: number;
  newPhrases: number;
}

/**
 * What one session did, for the summary: whole minutes from its time events (a session that ran
 * at all shows at least 1), cards answered, and the live phrases of the lessons it introduced.
 */
export function sessionTotals(
  content: Content,
  events: readonly ProgressEvent[],
  lessonIds: readonly string[],
): SessionTotals {
  let ms = 0;
  let reviews = 0;
  for (const event of events) {
    if (event.kind === "time") ms += event.data.ms;
    else if (event.kind === "answer") reviews++;
  }
  const introduced = new Set(lessonIds);
  const newPhrases = content.units
    .flatMap((u) => u.lessons)
    .filter((l) => introduced.has(l.id))
    .reduce((n, l) => n + l.items.filter((i) => !i.removed).length, 0);
  return { minutes: ms > 0 ? Math.max(1, Math.round(ms / MINUTE_MS)) : 0, reviews, newPhrases };
}

import type { Minutes } from "./minutes-picker";

/** The sub line under "Tere tagasi!". */
export function dueCopy(dueCount: number, hasNewLesson: boolean): string {
  const reviews =
    dueCount > 0 ? `${String(dueCount)} ${dueCount === 1 ? "review" : "reviews"}` : null;
  if (reviews && hasNewLesson) return `Welcome back. ${reviews} and a new lesson are ready.`;
  if (reviews) return `Welcome back. ${reviews} ${dueCount === 1 ? "is" : "are"} ready.`;
  if (hasNewLesson) return "Welcome back. A new lesson is ready.";
  return "Welcome back.";
}

/** Label on the start button. "Open" has no mockup copy, so it stays plain. */
export function startLabel(minutes: Minutes): string {
  return minutes === "open" ? "Start" : `Start ${String(minutes)} minutes`;
}

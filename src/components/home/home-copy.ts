/** The sub line under "Tere tagasi!". */
export function dueCopy(dueCount: number, hasNewLesson: boolean): string {
  const reviews =
    dueCount > 0 ? `${String(dueCount)} ${dueCount === 1 ? "review" : "reviews"}` : null;
  if (reviews && hasNewLesson) return `Welcome back. ${reviews} and a new lesson are ready.`;
  if (reviews) return `Welcome back. ${reviews} ${dueCount === 1 ? "is" : "are"} ready.`;
  if (hasNewLesson) return "Welcome back. A new lesson is ready.";
  return "All done for today.";
}

/** The review start: "Review 1 phrase", "Review {n} phrases". */
export function reviewLabel(dueCount: number): string {
  return dueCount === 1 ? "Review 1 phrase" : `Review ${String(dueCount)} phrases`;
}

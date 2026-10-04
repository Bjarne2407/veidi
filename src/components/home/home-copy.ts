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

/** The sub line with the test offered; the last unit has no next unit to name, so it is `dueCopy`. */
export function testOfferedCopy(unit: number, hasNext: boolean, dueCount: number): string {
  if (!hasNext) return dueCopy(dueCount, false);
  return `Welcome back. Unit ${String(unit)} is learned: pass its test to open unit ${String(unit + 1)}.`;
}

/** The sub line after a test tried today: "Unit {n} test again tomorrow." and the review count line. */
export function testTriedCopy(unit: number, dueCount: number): string {
  const reviews = dueCopy(dueCount, false).replace("Welcome back. ", "");
  return `Unit ${String(unit)} test again tomorrow. ${reviews}`;
}

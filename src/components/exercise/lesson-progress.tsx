interface LessonProgressProps {
  title: string;
  /** Zero-based index of the current screen. */
  index: number;
  total: number;
  /** Show "New lesson" as the kicker on any screen (a group screen on its own). */
  newLesson?: boolean;
  /** Replaces "New lesson" as the kicker and drops the count and the segments ("You can now say"). */
  kicker?: string;
  /** The first screen's kicker: "New lesson", or "Lesson" on a learned lesson's page. */
  name?: string;
}

/**
 * Where you are in a new lesson: the lesson's name (on the first screen "New lesson", because the
 * title is on the card), the count, and one segment per screen. Segments are ink, not brand, so
 * they don't read as a second session meter.
 */
export function LessonProgress({
  title,
  index,
  total,
  newLesson = false,
  kicker: label,
  name = "New lesson",
}: LessonProgressProps) {
  const kicker = "text-ink-3 m-0 text-sm font-normal";
  return (
    <div className="grid gap-2 px-5 pt-2">
      <div className="text-ink-3 flex justify-between gap-3 text-sm">
        {label !== undefined || index === 0 || newLesson ? (
          <p className={kicker}>{label ?? name}</p>
        ) : (
          <h1 className={kicker}>{title}</h1>
        )}
        {label === undefined ? (
          <span>
            {index + 1} of {total}
          </span>
        ) : null}
      </div>
      {label === undefined ? (
        <div aria-hidden="true" className="flex gap-1">
          {Array.from({ length: total }, (_, n) => (
            <i key={n} className={`rounded-pill h-1 flex-1 ${n <= index ? "bg-ink" : "bg-rule"}`} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

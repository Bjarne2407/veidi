import type { CSSProperties } from "react";

import type { DayLevel } from "./day-level";

// One hue, more is darker; level 0 is an empty day.
const MIX = [0, 28, 52, 76, 100] as const;

export function DayCell({
  level,
  title,
  className,
}: {
  level: DayLevel;
  title?: string;
  className?: string;
}) {
  const style: CSSProperties = {
    backgroundColor: `color-mix(in srgb, var(--brand) ${MIX[level]}%, var(--paper-3))`,
  };
  return (
    <span
      title={title}
      data-level={level}
      style={style}
      className={`block rounded-[3px] ${className ?? "h-[18px] w-2"}`}
    />
  );
}

import { type Ref, useId } from "react";

import { LeaveSessionSheet } from "@/components/exercise/leave-session-sheet";
import { FlowerMeter } from "@/components/kit/flower-meter";

interface ExerciseTopBarProps {
  /** The session's kind, left of the meter: "New lesson" or "Review". */
  label?: string;
  /** Session progress, 0 to 1. The flower opens a petal at each seventh. */
  progress: number;
  /** Whole minutes spent so far, for the leave sheet. */
  minutes: number;
  offline?: boolean;
  onEnd: () => void;
  onStay?: () => void;
  onReport: () => void;
  theme?: "light" | "dark";
  /** The flower meter's bud, for the summary flight. */
  budRef?: Ref<SVGSVGElement>;
}

const OFFLINE_NOTE = "Your answers are kept on this device and sent when you're back online.";

const ICON = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
  className: "size-5",
} as const;

const ICON_BUTTON =
  "text-ink-2 hover:bg-paper-2 grid size-11 flex-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

/** Close, the session's kind, the flower meter, a quiet offline pill when offline, and report a mistake. */
export function ExerciseTopBar({
  label,
  progress,
  minutes,
  offline = false,
  onEnd,
  onStay,
  onReport,
  theme,
  budRef,
}: ExerciseTopBarProps) {
  const noteId = useId();
  return (
    <div className="flex items-center gap-3 py-2 pr-3 pl-4">
      <LeaveSessionSheet
        minutes={minutes}
        onEnd={onEnd}
        {...(onStay ? { onStay } : {})}
        {...(theme ? { theme } : {})}
        trigger={
          <button type="button" aria-label="End session" className={ICON_BUTTON}>
            <svg {...ICON}>
              <path d="M6 6l12 12M18 6L6 18" />
            </svg>
          </button>
        }
      />
      {label ? <span className="text-ink-3 flex-none text-sm font-semibold">{label}</span> : null}
      <FlowerMeter progress={progress} {...(budRef ? { budRef } : {})} />
      {offline ? (
        <span
          role="status"
          title={OFFLINE_NOTE}
          aria-describedby={noteId}
          className="bg-paper-2 text-ink-2 inline-flex flex-none items-center gap-1.5 rounded-pill py-1.5 pr-3 pl-2 text-xs font-semibold"
        >
          <svg {...ICON} className="size-4">
            <path d="M7 18h10a4 4 0 0 0 .8-7.9A6 6 0 0 0 6.3 9 4.5 4.5 0 0 0 7 18z" />
            <path d="M4 4l16 16" />
          </svg>
          Offline
          <span id={noteId} className="sr-only">
            {OFFLINE_NOTE}
          </span>
        </span>
      ) : null}
      <button
        type="button"
        aria-label="Report a mistake"
        onClick={onReport}
        className={ICON_BUTTON}
      >
        <svg {...ICON}>
          <path d="M6 21V4h11l-2.5 4.5L17 13H6" />
        </svg>
      </button>
    </div>
  );
}

"use client";

import { ReportSheet, type ReportSheetProps } from "./report-sheet";

// Same 44 px target and focus ring as the exercise top bar's flag.
const ICON_BUTTON =
  "text-ink-2 hover:bg-paper-2 grid size-11 flex-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

type ReportButtonProps = Omit<ReportSheetProps, "trigger" | "open" | "onOpenChange">;

/** Flag button for phrase rows (next to the audio button) and answer sheets. */
export function ReportButton(props: ReportButtonProps) {
  return (
    <ReportSheet
      {...props}
      trigger={
        <button type="button" aria-label="Report a mistake" className={ICON_BUTTON}>
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth={2}
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden
            className="size-5"
          >
            <path d="M6 21V4h11l-2.5 4.5L17 13H6" />
          </svg>
        </button>
      }
    />
  );
}

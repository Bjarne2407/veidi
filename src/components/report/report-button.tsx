"use client";

import { ReportSheet, type ReportSheetProps } from "./report-sheet";

// Same 44 px target and focus ring as the exercise top bar's flag.
const ICON_BUTTON =
  "text-ink-2 hover:bg-paper-2 grid size-11 flex-none place-items-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

const PILL_BUTTON =
  "border-brand/35 text-ink inline-flex min-h-11 items-center gap-1.5 rounded-pill border-2 px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

type ReportButtonProps = Omit<ReportSheetProps, "trigger" | "open" | "onOpenChange"> & {
  /** `icon` (default) is the bare flag; `pill` shows the flag with the words. */
  variant?: "icon" | "pill";
};

/** Flag button for phrase rows (next to the audio button) and answer sheets. */
export function ReportButton({ variant = "icon", ...props }: ReportButtonProps) {
  const pill = variant === "pill";
  const flag = (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden
      className={pill ? "size-4" : "size-5"}
    >
      <path d="M6 21V4h11l-2.5 4.5L17 13H6" />
    </svg>
  );
  return (
    <ReportSheet
      {...props}
      trigger={
        pill ? (
          <button type="button" className={PILL_BUTTON}>
            {flag}
            Report a mistake
          </button>
        ) : (
          <button type="button" aria-label="Report a mistake" className={ICON_BUTTON}>
            {flag}
          </button>
        )
      }
    />
  );
}

"use client";

import { ReportSheet } from "./report-sheet";

// Same look as the footer's links.
const linkClass =
  "inline-flex min-h-11 items-center px-1 text-xs text-ink-3 underline decoration-rule underline-offset-[3px]";

/** The footer's "Report a mistake": no phrase, no item. */
export function FeedbackLink() {
  return (
    <ReportSheet
      trigger={
        <button type="button" className={linkClass}>
          Report a mistake
        </button>
      }
    />
  );
}

"use client";

import { useState } from "react";

import { timeAgo } from "../parts/time-ago";

// `now` is for tests; in the browser it is the clock. The server's render and the browser's
// differ by the time between them, so the time text is allowed to differ.
export function TimeAgoText({ at, now }: { at: string; now?: number | undefined }) {
  const [clock] = useState(() => now ?? Date.now());
  return (
    <time
      dateTime={at}
      suppressHydrationWarning
      className="text-ink-3 text-xs whitespace-nowrap tabular-nums"
    >
      {timeAgo(new Date(at), clock)}
    </time>
  );
}

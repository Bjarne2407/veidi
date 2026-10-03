"use client";

import { useState } from "react";

import { AdminPanel } from "../parts/admin-panel";
import { timeAgo } from "../parts/time-ago";

export interface SessionRow {
  userId: string;
  email: string | null;
  endedAt: string;
  ms: number;
  answers: number;
  startedLesson: boolean;
  unit: number | null;
}

// `now` is for tests; in the browser it is the clock. The server's render and the
// browser's differ by the time between them, so the time text is allowed to differ.
export function LatestSessionsPanel({ sessions, now }: { sessions: SessionRow[]; now?: number }) {
  const [at] = useState(() => now ?? Date.now());
  return (
    <AdminPanel title="Latest sessions" link={{ href: "/admin/users", label: "People" }}>
      {sessions.length === 0 ? (
        <p className="text-ink-2 text-sm">No sessions yet.</p>
      ) : (
        <ul>
          {sessions.map((s) => {
            const min = Math.max(1, Math.ceil(s.ms / 60_000));
            return (
              <li
                key={`${s.userId}:${s.endedAt}`}
                className="border-rule border-t py-2.5 first:border-t-0 first:pt-0 last:pb-0"
              >
                <div className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 font-semibold break-words">{s.email ?? "Guest"}</span>
                  <time
                    dateTime={s.endedAt}
                    suppressHydrationWarning
                    className="text-ink-3 text-xs whitespace-nowrap tabular-nums"
                  >
                    {timeAgo(new Date(s.endedAt), at)}
                  </time>
                </div>
                <p className="text-ink-3 text-xs">
                  {min} min, {s.answers} answers
                  {s.unit === null ? "" : ` · unit ${s.unit}`}
                  {s.startedLesson ? " · started a new lesson" : ""}
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </AdminPanel>
  );
}

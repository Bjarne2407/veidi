import Link from "next/link";
import { createContext, use } from "react";

import type { SyncStatus } from "@/client/sync";

/** The sync state for the line below. Null (the default) is a guest or a screen outside the learner. */
export const SyncStateContext = createContext<SyncStatus["state"] | null>(null);

/** One quiet line when the server refused this session: the events are not saved until the learner logs in again. */
export function SyncHaltedLine() {
  if (use(SyncStateContext) !== "halted") return null;
  return (
    <p
      role="status"
      className="bg-paper-2 text-ink-2 mx-auto my-1 flex w-fit max-w-[calc(100%-2rem)] flex-wrap items-center justify-center gap-x-2 rounded-pill px-4 py-1 text-center text-xs font-semibold"
    >
      <span>Not saved. Log in again to keep your progress.</span>
      <Link
        href="/save?mode=login"
        className="text-ink inline-flex min-h-11 items-center px-2 underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Log in
      </Link>
    </p>
  );
}

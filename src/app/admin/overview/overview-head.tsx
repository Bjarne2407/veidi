"use client";

import { useSyncExternalStore } from "react";

import { formatLoadedAt } from "../parts/format-loaded-at";

const subscribe = () => () => undefined;

// The page title and the moment the page was loaded, in the browser's own zone. The server
// does not know that zone, so its snapshot is empty and the browser fills the time in after
// hydration. useSyncExternalStore does this without an effect and without a mismatch: the
// time is derived from the prop, there is no state to set.
export function OverviewHead({ loadedAt }: { loadedAt: string }) {
  const text = useSyncExternalStore(
    subscribe,
    () => formatLoadedAt(new Date(loadedAt)),
    () => "",
  );
  return (
    <div className="col-span-full flex min-h-10 items-center justify-between gap-4">
      <h1 className="text-xl font-bold tracking-tight">Overview</h1>
      <span className="text-ink-3 text-sm tabular-nums">{text}</span>
    </div>
  );
}

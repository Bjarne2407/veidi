"use client";

import { cn } from "cn";
import { useEffect, useState } from "react";

import { Wordmark } from "@/components/kit/wordmark";

export interface LoadingSkeletonProps {
  /** Nothing shows until this many ms have passed, so quick loads never flash. */
  delayMs?: number;
  /**
   * When this load began (`Date.now()`). A skeleton that mounts later in the same load
   * counts the delay from here, so a hand-off between loading phases neither blanks
   * the screen nor restarts the 300 ms.
   */
  since?: number;
}

const SKEL = "bg-paper-2 block animate-pulse motion-reduce:animate-none";

function remaining(delayMs: number, since: number | undefined): number {
  if (since === undefined) return delayMs;
  return Math.max(0, delayMs - (Date.now() - since));
}

/** Round 5 `.skel-home`: the home shapes, pulsing, while events replay. */
export function LoadingSkeleton({ delayMs = 300, since }: LoadingSkeletonProps) {
  const [visible, setVisible] = useState(() => remaining(delayMs, since) === 0);

  useEffect(() => {
    const id = setTimeout(
      () => {
        setVisible(true);
      },
      remaining(delayMs, since),
    );
    return () => {
      clearTimeout(id);
    };
  }, [delayMs, since]);

  if (!visible) return null;
  return (
    <div className="bg-paper text-ink flex min-h-dvh flex-col">
      <header className="flex items-center justify-between py-2 pr-3 pl-4 md:px-6 md:py-4">
        <Wordmark />
        <span className={cn(SKEL, "h-9 w-13 rounded-pill")} />
      </header>
      <div
        role="status"
        aria-busy="true"
        aria-label="Loading"
        className="mx-auto flex w-full max-w-(--w-tablet) flex-1 flex-col items-center gap-3 px-6 py-4"
      >
        <span className={cn(SKEL, "mt-2 size-26 rounded-pill")} />
        <span className={cn(SKEL, "mt-3 h-10 w-55 rounded-md")} />
        <span className={cn(SKEL, "h-4 w-65 rounded-sm")} />
        <span className={cn(SKEL, "mt-8 h-18 w-full rounded-btn")} />
        <span className={cn(SKEL, "h-13 w-full rounded-btn")} />
      </div>
    </div>
  );
}

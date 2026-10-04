"use client";

import { useEffect, useRef } from "react";

import { Button } from "@/components/ui/button";

interface ListeningOffSheetProps {
  open: boolean;
  onContinue: () => void;
}

/**
 * Shown after "Can't listen now", in the feedback sheet's frame: a phone sheet, from md up one bar.
 * Controlled: the caller opens it and closes it from `onContinue`. Focus moves to Continue.
 */
export function ListeningOffSheet({ open, onContinue }: ListeningOffSheetProps) {
  const continueRef = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (open) continueRef.current?.focus({ preventScroll: true });
  }, [open]);
  if (!open) return null;
  return (
    <div
      role="status"
      aria-label="Listening is off"
      className="bg-paper-2 fixed inset-x-0 bottom-0 z-10 flex min-h-70 flex-col gap-1.5 rounded-t-lg px-5 pt-5 pb-[34px] text-left md:min-h-0 md:flex-row md:items-center md:gap-5 md:px-[max(20px,calc((100%-var(--w-exercise))/2))] md:pb-6 starting:translate-y-[40%] starting:opacity-40 transition-[transform,opacity] duration-(--dur) ease-(--ease-out)"
    >
      <div className="grid gap-1 md:flex-1">
        <span className="text-ink text-lg font-bold">Listening is off</span>
        <span className="text-ink-2 text-sm">
          You can turn listening exercises back on in Settings.
        </span>
      </div>
      <Button
        ref={continueRef}
        full
        onClick={onContinue}
        className="mt-auto md:mt-0 md:w-auto md:min-w-45"
      >
        Continue
      </Button>
    </div>
  );
}

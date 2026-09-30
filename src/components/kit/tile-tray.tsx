"use client";

import { cn } from "cn";
import { useEffect, useRef } from "react";

import { WordTile } from "@/components/kit/word-tile";

interface TileTrayProps {
  /** The bank, in the order shown. Duplicates are fine: tiles are tracked by index. */
  words: string[];
  /** Indices into `words`, in answer order. */
  value: number[];
  onChange: (next: number[]) => void;
  /** Ignore taps, e.g. after checking. */
  disabled?: boolean;
  className?: string;
}

// A tapped tile unmounts, so the tray hands focus on. Targets are `bank-<id>` or `answer-<id>`.
function focusAfterPlace(id: number, count: number, value: number[]): string {
  const free = (i: number) => i < count && !value.includes(i) && i !== id;
  const after = Array.from({ length: count }, (_, i) => i).filter((i) => i > id && free(i));
  const before = Array.from({ length: count }, (_, i) => i).filter((i) => i < id && free(i));
  const next = after[0] ?? before.at(-1);
  return next === undefined ? `answer-${String(id)}` : `bank-${String(next)}`;
}

function focusAfterRemove(id: number, value: number[]): string {
  const at = value.indexOf(id);
  const rest = value.filter((i) => i !== id);
  const neighbour = rest[at] ?? rest[at - 1];
  return neighbour === undefined ? `bank-${String(id)}` : `answer-${String(neighbour)}`;
}

// After the next render, focuses the tile with the queued `data-tile` target.
function useFocusHandoff() {
  const rootRef = useRef<HTMLDivElement>(null);
  const targetRef = useRef<string | null>(null);
  useEffect(() => {
    if (targetRef.current === null) return;
    rootRef.current?.querySelector<HTMLElement>(`[data-tile="${targetRef.current}"]`)?.focus();
    targetRef.current = null;
  });
  return {
    rootRef,
    focusNext: (next: string) => {
      targetRef.current = next;
    },
  };
}

/** The answer line and the bank. Tap a bank tile to place it, tap a placed tile to take it back. */
export function TileTray({ words, value, onChange, disabled = false, className }: TileTrayProps) {
  const placed = new Set(value);
  const { rootRef, focusNext } = useFocusHandoff();
  // Tiles are identified by their index in `words`, not by their text.
  const tiles = words.map((word, id) => ({ word, id }));
  return (
    <div ref={rootRef} className={cn("flex flex-col gap-4", className)}>
      <div
        role="group"
        aria-label="Your sentence"
        className="border-rule rounded-md flex min-h-30 flex-wrap content-start justify-center gap-2 border-2 border-dashed p-3"
      >
        {value.length === 0 && <span className="text-ink-3 m-auto">Tap the words in order</span>}
        {value.map((wordIndex) => (
          <WordTile
            key={wordIndex}
            data-tile={`answer-${String(wordIndex)}`}
            disabled={disabled}
            className="animate-pop-in"
            onClick={() => {
              focusNext(focusAfterRemove(wordIndex, value));
              onChange(value.filter((i) => i !== wordIndex));
            }}
          >
            {words[wordIndex]}
          </WordTile>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2.5 px-2">
        {tiles.map(({ word, id }) =>
          placed.has(id) ? (
            // Same size as the tile it holds, so the bank does not reflow.
            <span
              key={id}
              aria-hidden="true"
              className="bg-paper-2 rounded-tile min-h-11 px-4 py-2 text-2xl font-semibold text-transparent"
            >
              {word}
            </span>
          ) : (
            <WordTile
              key={id}
              data-tile={`bank-${String(id)}`}
              disabled={disabled}
              onClick={() => {
                focusNext(focusAfterPlace(id, words.length, value));
                onChange([...value, id]);
              }}
            >
              {word}
            </WordTile>
          ),
        )}
      </div>
    </div>
  );
}

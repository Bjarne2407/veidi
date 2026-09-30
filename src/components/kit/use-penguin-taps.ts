import { useEffect, useRef, useState } from "react";

import { registerTap } from "@/components/kit/penguin-logic";
import { speakEstonian } from "@/components/kit/speak-estonian";

export interface PenguinWord {
  et: string;
  en: string;
}

interface TapOptions {
  words: readonly PenguinWord[];
  onTap?: ((word: PenguinWord) => void) | undefined;
  onFlowerDrop?: (() => void) | undefined;
  reduced: boolean;
}

const BUBBLE_MS = 2000;
const DROP_MS = 2800;
const OOPS: PenguinWord = { et: "Oih!", en: "Oops!" };

/** Bubble text, squash and flower drop for a tapped penguin. */
export function usePenguinTaps({ words, onTap, onFlowerDrop, reduced }: TapOptions) {
  const [bubble, setBubble] = useState<PenguinWord | null>(null);
  const [dropping, setDropping] = useState(false);
  // Two identical keyframes under two names, so a tap during a squash restarts it.
  const [boing, setBoing] = useState<"a" | "b" | null>(null);
  const taps = useRef<number[]>([]);
  const next = useRef(0);

  useEffect(() => {
    if (!bubble) return;
    const id = setTimeout(() => {
      setBubble(null);
    }, BUBBLE_MS);
    return () => {
      clearTimeout(id);
    };
  }, [bubble]);

  useEffect(() => {
    if (!dropping) return;
    const id = setTimeout(() => {
      setDropping(false);
    }, DROP_MS);
    return () => {
      clearTimeout(id);
    };
  }, [dropping]);

  const tap = () => {
    const result = registerTap(taps.current, performance.now());
    taps.current = result.taps;
    if (result.drop) {
      setBubble({ ...OOPS });
      if (reduced) return;
      setDropping(true);
      onFlowerDrop?.();
      return;
    }
    setBoing((b) => (b === "a" ? "b" : "a"));
    const word = words[next.current++ % Math.max(words.length, 1)];
    if (!word) return;
    setBubble({ ...word });
    onTap?.(word);
    speakEstonian(word.et);
  };

  return { bubble, dropping, boing, tap };
}

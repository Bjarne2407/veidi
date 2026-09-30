"use client";

import { useRef, useState } from "react";

import { kannel } from "@/client/sound";
import { Penguin } from "@/components/kit/penguin";
import type { GlanceRequest } from "@/components/kit/use-live-eyes";
import type { PenguinWord } from "@/components/kit/use-penguin-taps";
import { WordTile } from "@/components/kit/word-tile";

// Words and tiles are the round 6 mockup's.
const WORDS: PenguinWord[] = [
  { et: "Tere!", en: "Hello!" },
  { et: "Aitäh!", en: "Thank you!" },
  { et: "Pingviin", en: "Penguin" },
  { et: "Kohv?", en: "Coffee?" },
  { et: "Tubli!", en: "Well done!" },
];
const TILES = ["saa", "on", "Ma", "aru", "sa", "ei"];
const quietBtn = "border-rule text-ink min-h-11 rounded-btn border-2 px-4 font-semibold";

function tapSound() {
  kannel.unlock();
  kannel.playTap();
}

/** Kit-only demo: move the pointer, type in the box, tap a tile, tap the penguin. */
export function LivePenguinDemo() {
  const caretRef = useRef<HTMLInputElement>(null);
  const [glance, setGlance] = useState<GlanceRequest>();
  const [quiet, setQuiet] = useState(false);
  const [drops, setDrops] = useState(0);
  return (
    <div className="flex flex-col items-center gap-4">
      <div className="pt-16">
        <Penguin
          pose="neutral"
          size={168}
          alive
          caretRef={caretRef}
          {...(glance ? { glance } : {})}
          words={WORDS}
          quiet={quiet}
          onTap={tapSound}
          onFlowerDrop={() => {
            kannel.playFlowerDrop();
            setDrops((n) => n + 1);
          }}
        />
      </div>
      <input
        ref={caretRef}
        type="text"
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        placeholder="Type here"
        aria-label="Your answer"
        className="bg-paper-2 text-ink border-rule w-full max-w-xs rounded-md border-2 px-4 py-3 text-center text-xl focus-visible:outline-2 focus-visible:outline-ring"
      />
      <div className="flex flex-wrap justify-center gap-2">
        {TILES.map((word) => (
          <WordTile
            key={word}
            onClick={(e) => {
              setGlance({ target: e.currentTarget, at: performance.now() });
            }}
          >
            {word}
          </WordTile>
        ))}
      </div>
      <button
        type="button"
        aria-pressed={quiet}
        className={quietBtn}
        onClick={() => {
          setQuiet((q) => !q);
        }}
      >
        Quiet (feedback sheet open): {quiet ? "on" : "off"}
      </button>
      <p className="text-ink-3 text-sm">Flower drops so far: {drops}</p>
    </div>
  );
}

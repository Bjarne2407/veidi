"use client";

import { useState } from "react";

import { kannel, setSoundEnabled } from "@/client/sound";

const btn = "border-rule text-ink min-h-11 rounded-btn border-2 px-4 font-semibold";

const BUTTONS = [
  {
    label: "Right (climbs)",
    play: () => {
      kannel.playAnswer("right");
    },
  },
  {
    label: "Almost (climbs)",
    play: () => {
      kannel.playAnswer("almost");
    },
  },
  {
    label: "Wrong (resets)",
    play: () => {
      kannel.playAnswer("wrong");
    },
  },
  {
    label: "Tap",
    play: () => {
      kannel.playTap();
    },
  },
  {
    label: "Flower drop",
    play: () => {
      kannel.playFlowerDrop();
    },
  },
  {
    label: "Chord",
    play: () => {
      kannel.playChord();
    },
  },
];

/** Kit-only demo: listen to each kannel sound by hand. */
export function SoundDemo() {
  const [on, setOn] = useState(true);
  return (
    <div className="flex flex-wrap gap-2">
      <button
        type="button"
        aria-pressed={on}
        className={btn}
        onClick={() => {
          setSoundEnabled(!on);
          setOn(!on);
        }}
      >
        Sounds: {on ? "on" : "off"}
      </button>
      {BUTTONS.map(({ label, play }) => (
        <button
          key={label}
          type="button"
          className={btn}
          onClick={() => {
            kannel.unlock();
            play();
          }}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

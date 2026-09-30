"use client";

import { useRef, useState } from "react";

import { AudioButton } from "@/components/kit/audio-button";
import { LetterBar } from "@/components/kit/letter-bar";

// No audio files ship in the repo, so this src fails to load and the
// buttons fall back to idle.
const NO_AUDIO = "/dev/kit/no-audio.mp3";

export function AudioLettersDemo() {
  const [value, setValue] = useState("kõrv");
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-4">
      <div className="bg-paper-2 flex flex-wrap items-center gap-6 rounded-md p-4">
        <AudioButton src={NO_AUDIO} />
        <AudioButton src={NO_AUDIO} size="large" />
      </div>
      <input
        ref={inputRef}
        value={value}
        onChange={(e) => {
          setValue(e.target.value);
        }}
        aria-label="Sample answer"
        className="bg-paper-2 text-ink rounded-md px-4 py-3 text-xl font-semibold focus-visible:outline-2 focus-visible:outline-ring"
      />
      <LetterBar inputRef={inputRef} />
    </div>
  );
}

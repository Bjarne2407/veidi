"use client";

import { useClip } from "@/components/kit/use-clip";

// The item's clip at normal speed. AudioButton is a round icon button named "Play"; the
// mockup's Reports page has a text button "Play audio", so this one drives the same hook.
export function PlayAudioButton({ src }: { src: string }) {
  const { playing, play } = useClip();
  return (
    <button
      type="button"
      data-state={playing ? "playing" : "idle"}
      onClick={() => {
        play(src, "normal");
      }}
      className="bg-paper-3 text-ink rounded-sm relative px-3.5 py-2 text-sm font-semibold whitespace-nowrap before:absolute before:-inset-y-1.5 before:inset-x-0 before:content-['']"
    >
      Play audio
    </button>
  );
}

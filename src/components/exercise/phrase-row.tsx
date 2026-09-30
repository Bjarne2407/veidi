import type { ReactNode } from "react";

import { AudioButton } from "@/components/kit/audio-button";

interface PhraseRowProps {
  et: string;
  en: string;
  /** Audio path for the Estonian text. Without one the row shows no buttons. */
  audioSrc?: string | undefined;
  /** Sits next to the audio button, e.g. the report flag. */
  report?: ReactNode;
}

/** One phrase of a new lesson: Estonian large, English below, audio on the right. */
export function PhraseRow({ et, en, audioSrc, report }: PhraseRowProps) {
  return (
    <li className="bg-paper-2 grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 rounded-md p-4 text-left">
      <span className="text-lg leading-tight font-semibold md:text-xl">{et}</span>
      <span className="text-ink-2 col-start-1 text-sm">{en}</span>
      {audioSrc || report ? (
        <div className="col-start-2 row-span-2 row-start-1 flex items-center gap-1">
          {audioSrc ? <AudioButton src={audioSrc} /> : null}
          {report}
        </div>
      ) : null}
    </li>
  );
}

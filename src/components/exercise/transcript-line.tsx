import { cn } from "cn";

import { DialogueLine } from "@/components/exercise/dialogue-line";
import { AudioButton } from "@/components/kit/audio-button";

interface TranscriptLineProps {
  /** 1-based, names the audio group. */
  number: number;
  who: string;
  et: string;
  en: string;
  mine: boolean;
  speaking: boolean;
  showEnglish: boolean;
  /** Missing audio shows the line without buttons. */
  src: string | undefined;
}

/** A dialogue bubble with its own play and slow buttons beside it. */
export function TranscriptLine({
  number,
  who,
  et,
  en,
  mine,
  speaking,
  showEnglish,
  src,
}: TranscriptLineProps) {
  return (
    <li className={cn("flex items-center gap-2", mine && "flex-row-reverse")}>
      <ul className="contents">
        <DialogueLine
          who={who}
          et={et}
          en={en}
          mine={mine}
          speaking={speaking}
          showEnglish={showEnglish}
        />
      </ul>
      {src ? (
        <span role="group" aria-label={`Line ${String(number)}`}>
          <AudioButton src={src} />
        </span>
      ) : null}
    </li>
  );
}

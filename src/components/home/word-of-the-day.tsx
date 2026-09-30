import { AudioButton } from "@/components/kit/audio-button";

export interface WordOfTheDayData {
  et: string;
  en: string;
  unit: number;
  audioSrc?: string;
}

/** Round 5 `.wotd`. The audio button shows only when there is a recording. */
export function WordOfTheDay({ et, en, unit, audioSrc }: WordOfTheDayData) {
  return (
    <div className="bg-paper-2 lg:bg-paper mt-4 flex items-center gap-3 rounded-md py-3 pr-3 pl-4 text-left">
      <p className="m-0 flex-1 leading-[1.3]">
        <small className="text-ink-3 block text-xs">Word of the day, from unit {unit}</small>
        <b className="text-lg font-bold tracking-[-0.01em]">{et}</b>
        <span className="text-ink-2 ml-1.5 text-sm">{en}</span>
      </p>
      {audioSrc ? <AudioButton src={audioSrc} slow={false} /> : null}
    </div>
  );
}

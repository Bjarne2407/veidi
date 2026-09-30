import { cn } from "cn";

interface DialogueLineProps {
  who: string;
  et: string;
  en: string;
  /** The learner's own line: brand-soft, on the right. */
  mine: boolean;
  /** A ring shows while the line is being played. */
  speaking: boolean;
  showEnglish: boolean;
}

/** One chat bubble of a dialogue. */
export function DialogueLine({ who, et, en, mine, speaking, showEnglish }: DialogueLineProps) {
  return (
    <li
      data-speaking={speaking}
      className={cn(
        "max-w-[84%] rounded-[20px] px-3.5 pt-2.5 pb-3 text-left transition-shadow duration-(--dur)",
        mine
          ? "bg-brand-soft justify-self-end rounded-br-[6px]"
          : "bg-paper-2 justify-self-start rounded-bl-[6px]",
        speaking && "ring-brand ring-[2.5px]",
      )}
    >
      <span className="text-ink-3 block text-xs font-semibold">{who}</span>
      <span className="block text-lg leading-tight font-semibold md:text-xl">{et}</span>
      {showEnglish ? <span className="text-ink-2 block text-sm">{en}</span> : null}
    </li>
  );
}

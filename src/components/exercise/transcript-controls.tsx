import { Button } from "@/components/ui/button";

interface TranscriptControlsProps {
  playing: boolean;
  showEnglish: boolean;
  onPlayAll: () => void;
  onToggleEnglish: () => void;
}

function Speaker() {
  return (
    <svg viewBox="0 0 24 24" aria-hidden="true" className="size-4.5">
      <path d="M4 9.5h3.5L12 6v12l-4.5-3.5H4z" fill="currentColor" />
      <path
        d="M15.5 9.5a3.5 3.5 0 0 1 0 5M18 7a7 7 0 0 1 0 10"
        stroke="currentColor"
        fill="none"
        strokeWidth="1.8"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** "Play all" and the English toggle above a dialogue. */
export function TranscriptControls({
  playing,
  showEnglish,
  onPlayAll,
  onToggleEnglish,
}: TranscriptControlsProps) {
  return (
    <div className="my-2 flex justify-center gap-2">
      <Button
        variant="accent"
        disabled={playing}
        onClick={onPlayAll}
        className="gap-1.5 px-4 py-2.5 text-sm"
      >
        <Speaker />
        Play all
      </Button>
      <Button variant="quiet" onClick={onToggleEnglish} className="bg-paper-2 px-4 py-2.5 text-sm">
        {showEnglish ? "Hide English" : "Show English"}
      </Button>
    </div>
  );
}

import { Button } from "@/components/ui/button";

interface TranscriptControlsProps {
  playing: boolean;
  showEnglish: boolean;
  onPlayAll: () => void;
  onToggleEnglish: () => void;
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
        className="px-4 py-2.5 text-sm"
      >
        Play all
      </Button>
      <Button variant="quiet" onClick={onToggleEnglish} className="bg-paper-2 px-4 py-2.5 text-sm">
        {showEnglish ? "Hide English" : "Show English"}
      </Button>
    </div>
  );
}

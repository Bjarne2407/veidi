import { CardLink } from "@/components/exercise/card-link";

interface CardLinksProps {
  onDontKnow?: (() => void) | undefined;
  onCantListen?: (() => void) | undefined;
}

/** The links under Check: "I don't know" where the card shows an answer, "Can't listen now" where it needs sound. */
export function CardLinks({ onDontKnow, onCantListen }: CardLinksProps) {
  if (!onDontKnow && !onCantListen) return null;
  return (
    <div className="flex flex-wrap justify-center gap-x-4 px-4 md:px-0">
      {onDontKnow ? <CardLink onClick={onDontKnow}>I don&apos;t know</CardLink> : null}
      {onCantListen ? <CardLink onClick={onCantListen}>Can&apos;t listen now</CardLink> : null}
    </div>
  );
}

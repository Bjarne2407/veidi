import type { ReactNode } from "react";

interface CardLinkProps {
  onClick: () => void;
  children: ReactNode;
}

/** round-5.html `.link`: a quiet underlined button for the way out of a card ("I don't know"). 44 px to tap. */
export function CardLink({ onClick, children }: CardLinkProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="text-ink-3 decoration-rule focus-visible:outline-ring min-h-11 px-1 text-xs underline underline-offset-3 focus-visible:outline-2 focus-visible:outline-offset-2"
    >
      {children}
    </button>
  );
}

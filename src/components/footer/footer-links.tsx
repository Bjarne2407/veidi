import Link from "next/link";
import type { ReactNode } from "react";

const linkClass =
  "inline-flex min-h-11 items-center px-1 text-xs text-ink-3 underline decoration-rule underline-offset-[3px] " +
  "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

export interface FooterLinksProps {
  /** Slot for the "Report a mistake" control, placed first in the links row. */
  feedback?: ReactNode;
}

/** The Privacy and Impressum links row, with an optional feedback control in front. */
export function FooterLinks({ feedback }: FooterLinksProps) {
  return (
    <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-3.5">
      {feedback}
      <Link href="/privacy" className={linkClass}>
        Privacy
      </Link>
      <Link href="/impressum" className={linkClass}>
        Impressum
      </Link>
    </nav>
  );
}

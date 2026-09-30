import Link from "next/link";
import type { ReactNode } from "react";

const linkClass =
  "inline-flex min-h-11 items-center px-1 text-xs text-ink-3 underline decoration-rule underline-offset-[3px]";

export interface FooterProps {
  /** Slot for the "Report a mistake" control, placed first in the links row. */
  feedback?: ReactNode;
}

export function Footer({ feedback }: FooterProps) {
  return (
    <footer className="flex flex-col items-center gap-2 pt-3 text-center">
      <nav aria-label="Legal" className="flex flex-wrap justify-center gap-x-3.5">
        {feedback}
        <Link href="/privacy" className={linkClass}>
          Privacy
        </Link>
        <Link href="/impressum" className={linkClass}>
          Impressum
        </Link>
      </nav>
      <p className="m-0 text-xs text-ink-3">
        Audio: Neurokõne (TartuNLP). Phrases are written with AI help and checked automatically, not
        by a native speaker. Please report mistakes.
      </p>
    </footer>
  );
}

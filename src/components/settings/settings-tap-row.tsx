import { cn } from "cn";
import Link from "next/link";

import { HomeIcon } from "@/components/home/home-icon";

export interface SettingsTapRowProps {
  label: string;
  hint?: string;
  href?: string;
  onClick?: () => void;
  icon?: "chev" | "download";
  /** Red label, for deleting. */
  danger?: boolean;
}

const ROW =
  "hover:bg-paper-3 flex min-h-14 w-full items-center justify-between gap-3 px-4 py-3 text-left " +
  "transition-colors duration-(--dur-fast) focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring";

/** A tappable settings row: a link when it has `href`, a button otherwise. */
export function SettingsTapRow({
  label,
  hint,
  href,
  onClick,
  icon = "chev",
  danger,
}: SettingsTapRowProps) {
  const content = (
    <>
      <span className={cn("font-semibold", danger && "text-wrong")}>
        {label}
        {hint ? <small className="text-ink-2 block text-xs font-normal">{hint}</small> : null}
      </span>
      <HomeIcon name={icon} className="text-ink-3 size-4.5 flex-none" />
    </>
  );
  if (href !== undefined) {
    return (
      <Link href={href} className={ROW}>
        {content}
      </Link>
    );
  }
  return (
    <button type="button" onClick={onClick} className={ROW}>
      {content}
    </button>
  );
}

import { cn } from "cn";
import Link from "next/link";
import type { ReactNode } from "react";

// A rounded panel with a title, an optional aside next to it and an optional link on the right.
export function AdminPanel({
  title,
  aside,
  link,
  className,
  children,
}: {
  title: string;
  aside?: ReactNode;
  link?: { href: string; label: string };
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("bg-paper-2 min-w-0 rounded-tile p-4", className)}>
      <header className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2">
        <h2 className="text-base font-bold">{title}</h2>
        {aside}
        {link ? (
          <Link
            href={link.href}
            className="text-ink relative text-sm font-semibold whitespace-nowrap underline before:absolute before:-inset-x-2 before:-inset-y-3 before:content-['']"
          >
            {link.label}
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

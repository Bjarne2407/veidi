import { cn } from "cn";
import Link from "next/link";
import type { ReactNode } from "react";

// A rounded panel with a title and an optional link on the right.
export function AdminPanel({
  title,
  link,
  className,
  children,
}: {
  title: string;
  link?: { href: string; label: string };
  className?: string;
  children: ReactNode;
}) {
  return (
    <section className={cn("bg-paper-2 min-w-0 rounded-tile p-4", className)}>
      <header className="mb-3.5 flex items-baseline justify-between gap-3">
        <h2 className="text-base font-bold">{title}</h2>
        {link ? (
          <Link href={link.href} className="text-brand text-sm font-semibold whitespace-nowrap">
            {link.label}
          </Link>
        ) : null}
      </header>
      {children}
    </section>
  );
}

"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Overview" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/users", label: "People" },
  { href: "/admin/content", label: "Content" },
  { href: "/admin/invites", label: "Invites" },
];

const LINK =
  "text-ink-2 rounded-pill lg:rounded-sm flex min-h-11 shrink-0 items-center justify-between gap-2 px-3.5 py-2 font-semibold whitespace-nowrap no-underline lg:px-3";

// On a phone the row scrolls sideways; bring the current link into view when it mounts.
function scrollToCurrent(link: HTMLAnchorElement | null) {
  if (link && typeof link.scrollIntoView === "function") {
    link.scrollIntoView({ inline: "nearest", block: "nearest" });
  }
}

export function AdminNav({ openReports }: { openReports: number }) {
  const pathname = usePathname();
  return (
    <nav
      aria-label="Admin"
      className="flex gap-1 overflow-x-auto lg:flex-col lg:gap-0.5 lg:overflow-visible"
    >
      {LINKS.map(({ href, label }) => {
        const isActive =
          href === "/admin"
            ? pathname === href
            : pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            ref={isActive ? scrollToCurrent : undefined}
            className={cn(LINK, isActive && "bg-paper text-ink")}
          >
            {label}
            {href === "/admin/reports" && openReports > 0 ? " " : null}
            {href === "/admin/reports" && openReports > 0 ? (
              <span className="bg-brand text-brand-ink rounded-pill min-w-5 px-1.5 text-center text-xs leading-5 font-bold">
                {openReports}
              </span>
            ) : null}
          </Link>
        );
      })}
    </nav>
  );
}

"use client";

import { cn } from "cn";
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/admin", label: "Access" },
  { href: "/admin/reports", label: "Reports" },
  { href: "/admin/users", label: "Users" },
  { href: "/admin/analytics", label: "Analytics" },
  { href: "/admin/content", label: "Content" },
];

const LINK =
  "text-ink-2 rounded-pill inline-flex min-h-11 items-center px-3.5 py-2 font-semibold no-underline";

export function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="mt-4 flex flex-wrap gap-1 border-b border-rule pb-2">
      {LINKS.map(({ href, label }) => {
        const isActive = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            aria-current={isActive ? "page" : undefined}
            className={cn(LINK, isActive && "bg-paper-2 text-ink")}
          >
            {label}
          </Link>
        );
      })}
    </nav>
  );
}

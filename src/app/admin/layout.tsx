import type { Metadata } from "next";
import { headers } from "next/headers";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { adminPageAccess } from "@/server/admin/guard";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const access = await adminPageAccess(await headers());
  if (access === "login") redirect("/save?mode=login");
  if (access === "not_found") notFound();

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-6">
      <h1 className="text-2xl font-semibold text-ink">Admin</h1>
      <nav className="mt-4 flex gap-4 border-b border-rule pb-2 text-ink-2">
        <Link href="/admin" className="flex min-h-11 items-center">
          Access
        </Link>
        <Link href="/admin/reports" className="flex min-h-11 items-center">
          Reports
        </Link>
        <Link href="/admin/users" className="flex min-h-11 items-center">
          Users
        </Link>
      </nav>
      <main className="py-6">{children}</main>
    </div>
  );
}

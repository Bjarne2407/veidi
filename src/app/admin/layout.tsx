import type { Metadata } from "next";
import Link from "next/link";

import { shellStatus } from "@/server/admin/shell-status";

import { AdminNav } from "./admin-nav";
import { StatusBox } from "./parts/status-box";
import { requireAdminPage } from "./require-admin-page";

export const metadata: Metadata = { robots: { index: false, follow: false } };

// One grid: the side bar is two cells (navigation, status) so the status box sits at its
// bottom at lg and after the page below it, with a single switch in the DOM.
export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdminPage();
  const status = await shellStatus(new Date());

  return (
    <div className="mx-auto grid w-full max-w-[1280px] grid-cols-[minmax(0,1fr)] lg:min-h-dvh lg:grid-cols-[216px_minmax(0,1fr)] lg:grid-rows-[auto_1fr]">
      <aside
        aria-label="Veidi admin"
        className="bg-paper-2 flex flex-col gap-3 px-4 pt-5 pb-3 lg:col-start-1 lg:row-start-1 lg:gap-0 lg:px-3 lg:pb-0"
      >
        <div className="text-lg font-extrabold tracking-[-0.01em] lg:px-3 lg:pb-4">
          Veidi <span className="text-ink-3 font-medium">admin</span>
        </div>
        <AdminNav openReports={status.openReportGroups} />
      </aside>
      <main className="px-4 py-6 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:px-6">
        {children}
      </main>
      <aside
        aria-label="Veidi admin"
        className="bg-paper-2 flex flex-col gap-2 px-4 pt-3 pb-5 lg:col-start-1 lg:row-start-2 lg:justify-end lg:px-3"
      >
        <StatusBox mode={status.mode} mailToday={status.mailToday} />
        <Link href="/" className="text-ink-3 flex min-h-11 items-center px-3 text-sm no-underline">
          Back to the app
        </Link>
      </aside>
    </div>
  );
}

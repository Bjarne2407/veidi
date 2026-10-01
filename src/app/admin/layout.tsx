import type { Metadata } from "next";

import { AdminNav } from "./admin-nav";
import { requireAdminPage } from "./require-admin-page";

export const metadata: Metadata = { robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  await requireAdminPage();

  return (
    <div className="mx-auto w-full max-w-(--w-tablet) px-4 lg:max-w-(--w-page) py-6">
      <h1 className="text-2xl leading-[1.1] font-bold tracking-[-0.02em] text-ink">Admin</h1>
      <AdminNav />
      <main className="py-6">{children}</main>
    </div>
  );
}

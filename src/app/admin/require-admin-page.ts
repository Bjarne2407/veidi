// Every admin page and layout calls this first, before any query. A layout check alone
// is not re-run on client navigation, so each page guards its own data (Next 16
// authentication guide, "Layouts and auth checks").
import { headers } from "next/headers";
import { notFound, redirect } from "next/navigation";

import { adminPageAccess } from "@/server/admin/guard";

export async function requireAdminPage(): Promise<void> {
  const access = await adminPageAccess(await headers());
  if (access === "login") redirect("/save?mode=login&next=admin");
  if (access === "not_found") notFound();
}

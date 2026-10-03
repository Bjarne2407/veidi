import { requireAdminPage } from "./require-admin-page";

export const dynamic = "force-dynamic";

export default async function AdminOverviewPage() {
  await requireAdminPage();
  return <h2 className="text-xl font-semibold text-ink">Overview</h2>;
}

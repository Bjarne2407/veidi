import { analyticsTiles } from "@/server/admin/analytics";

import { requireAdminPage } from "../require-admin-page";
import { TileGrid } from "./tile-grid";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requireAdminPage();
  const tiles = await analyticsTiles(new Date());

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-ink">Analytics</h2>
      <TileGrid tiles={tiles} />
    </div>
  );
}

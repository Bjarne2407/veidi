import { content } from "@/generated/content";
import { analyticsFunnel, analyticsTiles } from "@/server/admin/analytics";

import { requireAdminPage } from "../require-admin-page";
import { Funnel } from "./funnel";
import { TileGrid } from "./tile-grid";

export const dynamic = "force-dynamic";

export default async function AdminAnalyticsPage() {
  await requireAdminPage();
  const firstLessonId = content.units[0].lessons[0].id;
  const [tiles, funnel] = await Promise.all([
    analyticsTiles(new Date()),
    analyticsFunnel(firstLessonId),
  ]);

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold text-ink">Analytics</h2>
      <TileGrid tiles={tiles} />
      <h3 className="text-lg font-semibold text-ink">Funnel</h3>
      <Funnel funnel={funnel} />
    </div>
  );
}

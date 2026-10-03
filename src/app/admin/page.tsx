import { content } from "@/generated/content";
import { analyticsFunnel } from "@/server/admin/analytics";
import { itemsFor } from "@/server/admin/content-items";
import { lessonStarts, phraseErrorRates } from "@/server/admin/content-quality";
import { dailyOverview } from "@/server/admin/overview-daily";
import { newestInvites, peopleOverview } from "@/server/admin/overview-people";
import { latestSessions, practiceHours } from "@/server/admin/overview-sessions";
import { listReports } from "@/server/admin/reports";

import { AnswersChart } from "./overview/answers-chart";
import { HardestPhrasesPanel } from "./overview/hardest-phrases-panel";
import { InviteFunnel } from "./overview/invite-funnel";
import { InvitesPanel } from "./overview/invites-panel";
import { LatestSessionsPanel } from "./overview/latest-sessions-panel";
import { OpenReportsPanel } from "./overview/open-reports-panel";
import { OverviewHead } from "./overview/overview-head";
import { OverviewTiles } from "./overview/overview-tiles";
import { PracticeHours } from "./overview/practice-hours";
import { ReachPanel } from "./overview/reach-panel";
import { reachUnits } from "./overview/reach-units";
import { groupReports, type ReportGroup } from "./parts/group-reports";
import { requireAdminPage } from "./require-admin-page";

export const dynamic = "force-dynamic";

// The three newest open groups, with only the fields the panel draws.
function firstOpen(groups: ReportGroup[]) {
  return groups
    .filter((g) => !g.resolved)
    .slice(0, 3)
    .map(({ key, itemId, count, createdAt, category, note }) => ({
      key,
      itemId,
      count,
      createdAt,
      category,
      note,
    }));
}

// Desktop: a 12-column grid. Below lg one column, in the order the plan gives; `order-*`
// reorders it there and `lg:order-none` hands the desktop order back to the DOM.
export default async function AdminOverviewPage() {
  await requireAdminPage();
  const now = new Date();
  const firstLessonId = content.units[0].lessons[0].id;
  const [daily, people, funnel, hours, starts, phrases, sessions, reports, invites] =
    await Promise.all([
      dailyOverview(now),
      peopleOverview(now),
      analyticsFunnel(firstLessonId),
      practiceHours(now),
      lessonStarts(),
      phraseErrorRates(now),
      latestSessions(now),
      listReports(),
      newestInvites(),
    ]);

  const openReports = firstOpen(groupReports(reports));
  const hardestThree = phrases.slice(0, 3);
  const items = itemsFor([
    ...openReports.flatMap((g) => (g.itemId === null ? [] : [g.itemId])),
    ...hardestThree.map((p) => p.itemId),
  ]);
  const hardest = hardestThree.map((p) => ({
    itemId: p.itemId,
    et: items.get(p.itemId)?.et ?? null,
    en: items.get(p.itemId)?.en ?? null,
    attempts: p.attempts,
    wrong: p.wrong,
  }));

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      <OverviewHead loadedAt={now.toISOString()} />
      <OverviewTiles daily={daily} people={people} />
      <div className="order-3 min-w-0 lg:order-none [&>*]:h-full lg:col-span-8">
        <AnswersChart data={daily} />
      </div>
      <div className="order-6 min-w-0 lg:order-none [&>*]:h-full lg:col-span-4">
        <InviteFunnel funnel={funnel} />
      </div>
      <div className="order-7 min-w-0 lg:order-none [&>*]:h-full lg:col-span-4">
        <PracticeHours hours={hours} />
      </div>
      <div className="order-8 min-w-0 lg:order-none [&>*]:h-full lg:col-span-4">
        <ReachPanel units={reachUnits(content.units, starts)} />
      </div>
      <div className="order-9 min-w-0 lg:order-none [&>*]:h-full lg:col-span-4">
        <HardestPhrasesPanel rows={hardest} />
      </div>
      <div className="order-5 min-w-0 lg:order-none [&>*]:h-full lg:col-span-4">
        <LatestSessionsPanel sessions={sessions} />
      </div>
      <div className="order-2 min-w-0 lg:order-none [&>*]:h-full lg:col-span-4">
        <OpenReportsPanel groups={openReports} items={items} />
      </div>
      <div className="order-10 min-w-0 lg:order-none [&>*]:h-full lg:col-span-4">
        <InvitesPanel invites={invites} />
      </div>
    </div>
  );
}

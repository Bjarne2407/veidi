import { FactList } from "./fact-list";
import { formatDay } from "./format-when";
import { GroupTitle } from "./group-title";
import { ItemFact } from "./item-fact";
import { MarkResolvedButton } from "./mark-resolved-button";
import { PlayAudioButton } from "./play-audio-button";
import { ReportCard } from "./report-card";
import type { ReportGroupProps } from "./report-group-props";

// One group in full: title, English, facts and a card per report.
export function ReportDetail({
  group,
  now,
  timeZone,
}: {
  group: ReportGroupProps;
  now: number;
  timeZone?: string | undefined;
}) {
  const { answers } = group;
  return (
    <section className="bg-paper-2 rounded-tile min-w-0 p-4">
      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="min-w-0">
          <h2 className="text-xl leading-tight font-bold tracking-tight">
            <GroupTitle group={group} />
          </h2>
          {group.en === null ? null : <p className="text-ink-2 break-words">{group.en}</p>}
        </div>
        <div className="flex items-center gap-2">
          {group.audio === null ? null : <PlayAudioButton src={group.audio} />}
          {group.resolvedAt === null ? (
            <MarkResolvedButton ids={group.reports.map((r) => r.id)} />
          ) : (
            <span className="text-ink-2 text-sm">
              Resolved {formatDay(group.resolvedAt, timeZone)}
            </span>
          )}
        </div>
      </div>
      <div className="mt-4 flex flex-col gap-1">
        <FactList
          facts={[
            { label: "Kind", value: group.kinds.join(", ") },
            { label: "Where", value: group.where },
          ]}
        />
        {group.itemId === null ? null : <ItemFact id={group.itemId} />}
        <FactList
          facts={[
            {
              label: "Answers",
              value: answers
                ? `${Math.round((100 * answers.wrong) / answers.attempts)}% wrong in ${answers.attempts} attempts`
                : null,
            },
          ]}
        />
      </div>
      <div className="mt-3 flex flex-col gap-3">
        {group.reports.map((r) => (
          <ReportCard key={r.id} report={r} now={now} timeZone={timeZone} />
        ))}
      </div>
    </section>
  );
}

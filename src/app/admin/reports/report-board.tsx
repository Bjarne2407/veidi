"use client";

import { useState } from "react";

import { TimeAgoText } from "../overview/time-ago-text";
import { Tag } from "../parts/tag";
import { GroupTitle } from "./group-title";
import { ReportDetail } from "./report-detail";
import type { ReportGroupProps } from "./report-group-props";

// `now` and `timeZone` are for tests; in the browser they are the clock and the zone.
// From `lg` up: the list on the left, the picked group on the right (the first one until a
// row is picked). Below `lg`: every group in full. Both are in the DOM and CSS shows one,
// as the People page does. The phone order comes first.
export function ReportBoard({
  groups,
  empty,
  now,
  timeZone,
}: {
  groups: ReportGroupProps[];
  empty: string;
  now?: number | undefined;
  timeZone?: string | undefined;
}) {
  const [pickedKey, setPickedKey] = useState<string | null>(null);
  const [clock] = useState(() => now ?? Date.now());
  const picked = groups.find((g) => g.key === pickedKey) ?? groups[0];

  if (!picked) {
    return (
      <section className="bg-paper-2 rounded-tile p-4">
        <p className="text-ink-2 text-sm">{empty}</p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-3 lg:grid lg:grid-cols-12 lg:items-start lg:gap-4">
      <div data-testid="phone-groups" className="flex flex-col gap-3 lg:hidden">
        {groups.map((g) => (
          <ReportDetail key={g.key} group={g} now={clock} timeZone={timeZone} />
        ))}
      </div>
      <section className="bg-paper-2 rounded-tile hidden min-w-0 p-2 lg:col-span-5 lg:block">
        <ul data-testid="group-list">
          {groups.map((g) => (
            <li key={g.key} className="[&:not(:first-child)]:mt-0.5">
              <button
                type="button"
                aria-current={g.key === picked.key ? "true" : undefined}
                onClick={() => {
                  setPickedKey(g.key);
                }}
                className="aria-[current]:bg-paper block min-h-11 w-full rounded-sm px-3 py-2.5 text-left"
              >
                <span className="flex items-baseline justify-between gap-3">
                  <GroupTitle group={g} />
                  <TimeAgoText at={g.createdAt} now={clock} />
                </span>
                <span className="text-ink-2 mt-0.5 flex items-baseline justify-between gap-3 text-sm">
                  <span>{g.category}</span>
                  {g.count > 1 ? <Tag>{g.count} reports</Tag> : null}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>
      <div data-testid="picked-group" className="hidden min-w-0 lg:col-span-7 lg:block">
        <ReportDetail group={picked} now={clock} timeZone={timeZone} />
      </div>
    </div>
  );
}

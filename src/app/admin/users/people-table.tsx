"use client";

import { useState } from "react";

import { DayCell } from "../parts/day-cell";
import type { DayLevel } from "../parts/day-level";
import { Tag } from "../parts/tag";
import { formatJoined, formatLastActive } from "./people-format";
import { nextSort, personName, SORT_COLUMNS, sortUsers, START_SORT } from "./people-sort";
import { PeopleStrip } from "./people-strip";
import { SortHeader } from "./sort-header";
import { UserActions } from "./user-actions";
import type { UserRowProps } from "./user-row-props";

const NONE = "–";
const LEGEND_LEVELS: DayLevel[] = [0, 1, 2, 3, 4];
const TH = "text-ink-3 pr-3 pb-2 text-xs font-semibold whitespace-nowrap last:pr-0";
const TD = "border-rule border-t py-2 pr-3 align-middle last:pr-0";
const NUMBER = `${TD} text-right tabular-nums`;
const MUTED = `${TD} text-ink-2 text-sm whitespace-nowrap`;

// The table from `lg` up; below it the phone rows of people-cards.tsx show instead.
export function PeopleTable({ users, now }: { users: UserRowProps[]; now: string }) {
  const [sort, setSort] = useState(START_SORT);
  const rows = sortUsers(users, sort);
  const nowDate = new Date(now);
  const sortedLabel = SORT_COLUMNS.find((c) => c.key === sort.key)?.label.toLowerCase();
  const header = (key: (typeof SORT_COLUMNS)[number]["key"]) => {
    const column = SORT_COLUMNS.find((c) => c.key === key);
    if (!column) return null;
    return (
      <SortHeader
        label={column.label}
        dir={sort.key === key ? sort.dir : null}
        isRight={key !== "person" && key !== "invite" && key !== "joined"}
        onSort={() => {
          setSort(nextSort(sort, key));
        }}
      />
    );
  };

  return (
    <section className="bg-paper-2 rounded-tile hidden min-w-0 p-4 lg:block">
      <TableHint sortedLabel={sortedLabel} />
      <div className="overflow-x-auto">
        <table className="w-full border-collapse">
          <thead>
            <tr>
              {header("person")}
              {header("invite")}
              {header("joined")}
              <th className={`${TH} text-left`}>Last 30 days</th>
              {header("streak")}
              {header("days")}
              {header("answers")}
              {header("unit")}
              {header("lastActive")}
              <th className={TH} />
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={10} className={`${TD} text-ink-2`}>
                  No one matches.
                </td>
              </tr>
            ) : (
              rows.map((u) => <PersonTableRow key={u.id} user={u} now={nowDate} />)
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function PersonTableRow({ user: u, now }: { user: UserRowProps; now: Date }) {
  const name = personName(u);
  return (
    <tr>
      <td className={`${TD} max-w-[210px]`}>
        <span className="flex items-center gap-2">
          <span className="min-w-0 truncate font-semibold" title={name}>
            {name}
          </span>
          {u.isBanned ? <Tag>Banned</Tag> : null}
        </span>
      </td>
      <td className={`${MUTED} max-w-40 truncate`}>{u.label ?? NONE}</td>
      <td className={MUTED}>{formatJoined(u.joinedAt, now)}</td>
      <td className={TD}>
        <PeopleStrip days={u.days} />
      </td>
      <td className={`${NUMBER} font-bold`}>{u.streak === 0 ? NONE : u.streak}</td>
      <td className={NUMBER}>{u.daysActive}</td>
      <td className={NUMBER}>{u.answers}</td>
      <td className={NUMBER}>{u.currentUnit ?? NONE}</td>
      <td className={`${MUTED} text-right`}>{formatLastActive(u.daysSinceActive)}</td>
      <td className={`${TD} text-right`}>
        <UserActions id={u.id} name={name} isBanned={u.isBanned} />
      </td>
    </tr>
  );
}

function TableHint({ sortedLabel }: { sortedLabel: string | undefined }) {
  return (
    <div className="mb-2.5 flex flex-wrap items-baseline justify-between gap-x-3 gap-y-2">
      <span className="text-ink-2 text-sm">{`Click a column to sort. Sorted by ${sortedLabel}.`}</span>
      <span className="text-ink-3 inline-flex items-center gap-[5px] text-xs">
        0 min
        <span aria-hidden="true" className="inline-flex gap-[5px]">
          {LEGEND_LEVELS.map((level) => (
            <DayCell key={level} level={level} className="size-[11px]" />
          ))}
        </span>
        15+ min a day
      </span>
    </div>
  );
}

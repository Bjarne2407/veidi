"use client";

import dynamic from "next/dynamic";
import { useState } from "react";

import { SegmentedControl } from "../parts/segmented-control";
import { countUsers, FILTER_OPTIONS, filterUsers, type PeopleFilter } from "./people-filter";
import type { UserRowProps } from "./user-row-props";

// The rows render in the browser only: server-rendering 500 of them costs more CPU
// than a Workers Free request may use (plan 16 step 5). The head (h1, search, filter)
// is light and stays in the server HTML.
const UserRows = dynamic(() => import("./user-rows").then((m) => m.UserRows), { ssr: false });

export function UserList({ users, now }: { users: UserRowProps[]; now: string }) {
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState<PeopleFilter>("all");
  const counts = countUsers(users);
  const options = FILTER_OPTIONS.map((o) => ({
    value: o.value,
    label: `${o.label} ${counts[o.value]}`,
  }));

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h1 className="text-xl font-bold tracking-tight">People</h1>
        <div className="flex min-w-0 flex-wrap items-center gap-3">
          <input
            type="search"
            aria-label="Search email or invite"
            placeholder="Search email or invite"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
            }}
            className="border-rule placeholder:text-ink-3 focus:border-brand min-h-11 w-full min-w-0 rounded-sm border-2 bg-transparent px-3 py-1.5 outline-none sm:w-60"
          />
          <SegmentedControl options={options} value={filter} onChange={setFilter} />
        </div>
      </div>
      <UserRows users={filterUsers(users, search, filter)} now={now} />
    </div>
  );
}

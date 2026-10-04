"use client";

import { PeopleCards } from "./people-cards";
import { PeopleTable } from "./people-table";
import type { UserRowProps } from "./user-row-props";

// The table from `lg` up and the phone rows below it, for the people the head's search and
// filter let through. Both lists are in the DOM and CSS shows one: the table keeps its own
// sort state, and a media query hook would add a client-only branch for little gain.
export function UserRows({ users, now }: { users: UserRowProps[]; now: string }) {
  return (
    <>
      <PeopleTable users={users} now={now} />
      <PeopleCards users={users} />
    </>
  );
}

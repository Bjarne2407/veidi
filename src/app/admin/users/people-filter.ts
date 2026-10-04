import type { UserRowProps } from "./user-row-props";

export type PeopleFilter = "all" | "saved" | "guests" | "banned";

export const FILTER_OPTIONS: { value: PeopleFilter; label: string }[] = [
  { value: "all", label: "All" },
  { value: "saved", label: "Saved" },
  { value: "guests", label: "Guests" },
  { value: "banned", label: "Banned" },
];

type Searchable = Pick<UserRowProps, "email" | "label">;

/** The email or the invite label contains the text, anywhere, ignoring case. Blank matches all. */
export function matchesSearch(user: Searchable, search: string): boolean {
  const needle = search.trim().toLowerCase();
  if (needle === "") return true;
  return [user.email, user.label].some((v) => v?.toLowerCase().includes(needle) === true);
}

/** Saved is "not a guest"; Banned is its own list, a banned person is also Saved or a Guest. */
function matchesFilter(
  user: Pick<UserRowProps, "isGuest" | "isBanned">,
  filter: PeopleFilter,
): boolean {
  switch (filter) {
    case "all":
      return true;
    case "saved":
      return !user.isGuest;
    case "guests":
      return user.isGuest;
    case "banned":
      return user.isBanned;
  }
}

/** Search and filter together, in the order given. */
export function filterUsers(
  users: UserRowProps[],
  search: string,
  filter: PeopleFilter,
): UserRowProps[] {
  return users.filter((u) => matchesSearch(u, search) && matchesFilter(u, filter));
}

/** The numbers on the control: over the whole list, so they do not move while typing. */
export function countUsers(users: UserRowProps[]): Record<PeopleFilter, number> {
  return {
    all: users.length,
    saved: users.filter((u) => matchesFilter(u, "saved")).length,
    guests: users.filter((u) => matchesFilter(u, "guests")).length,
    banned: users.filter((u) => matchesFilter(u, "banned")).length,
  };
}

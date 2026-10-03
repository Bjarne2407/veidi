import type { UserRowProps } from "./user-row-props";

export type SortKey =
  "person" | "invite" | "joined" | "streak" | "days" | "answers" | "unit" | "lastActive";
export type SortDir = "asc" | "desc";
export interface Sort {
  key: SortKey;
  dir: SortDir;
}

/** Column headers in order; `label` is the header's text, the hint line says it in lowercase. */
export const SORT_COLUMNS: { key: SortKey; label: string }[] = [
  { key: "person", label: "Person" },
  { key: "invite", label: "Invite" },
  { key: "joined", label: "Joined" },
  { key: "streak", label: "Streak" },
  { key: "days", label: "Days" },
  { key: "answers", label: "Answers" },
  { key: "unit", label: "Unit" },
  { key: "lastActive", label: "Last active" },
];

/** Last active, newest first. */
export const START_SORT: Sort = { key: "lastActive", dir: "desc" };

/** What a click on a header does: the same column turns the direction, another starts at its own. */
export function nextSort(current: Sort, key: SortKey): Sort {
  if (current.key === key) return { key, dir: current.dir === "desc" ? "asc" : "desc" };
  return { key, dir: key === "person" || key === "invite" ? "asc" : "desc" };
}

/** "Person" for display and for sorting: the email, or "Guest". */
export function personName(user: Pick<UserRowProps, "email">): string {
  return user.email ?? "Guest";
}

// A number, a string or null (no value: always last). Last active is negated so that "desc"
// (more first) is the newest first.
function valueOf(user: UserRowProps, key: SortKey): number | string | null {
  switch (key) {
    case "person":
      return personName(user).toLowerCase();
    case "invite":
      return user.label?.toLowerCase() ?? null;
    case "joined":
      return Date.parse(user.joinedAt);
    case "streak":
      return user.streak;
    case "days":
      return user.daysActive;
    case "answers":
      return user.answers;
    case "unit":
      return user.currentUnit;
    case "lastActive":
      return user.daysSinceActive === null ? null : -user.daysSinceActive;
  }
}

function compare(a: number | string, b: number | string): number {
  if (typeof a === "string" && typeof b === "string") return a < b ? -1 : a > b ? 1 : 0;
  return Number(a) - Number(b);
}

/** A sorted copy. Missing values stay last in both directions; ties: newest joined, then id. */
export function sortUsers(users: UserRowProps[], { key, dir }: Sort): UserRowProps[] {
  const sign = dir === "asc" ? 1 : -1;
  return [...users].sort((a, b) => {
    const va = valueOf(a, key);
    const vb = valueOf(b, key);
    if (va === null && vb !== null) return 1;
    if (va !== null && vb === null) return -1;
    const byValue = va === null || vb === null ? 0 : sign * compare(va, vb);
    if (byValue !== 0) return byValue;
    const byJoined = Date.parse(b.joinedAt) - Date.parse(a.joinedAt);
    if (byJoined !== 0) return byJoined;
    return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  });
}

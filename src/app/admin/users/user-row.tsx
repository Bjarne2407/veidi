import type { AdminUser } from "@/server/admin/users";

import { formatLastActive } from "./people-format";
import { personName } from "./people-sort";
import { UserActions } from "./user-actions";

const DATE = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const NONE = "–";

/** What the People page draws; the page sends the browser nothing else. */
export type UserRowProps = Pick<
  AdminUser,
  | "id"
  | "label"
  | "email"
  | "isGuest"
  | "joinedAt"
  | "streak"
  | "daysActive"
  | "answers"
  | "currentUnit"
  | "isBanned"
  | "days"
  | "daysSinceActive"
>;

export function UserRow({
  id,
  label,
  email,
  isGuest,
  joinedAt,
  daysSinceActive,
  streak,
  daysActive,
  answers,
  currentUnit,
  isBanned,
}: UserRowProps) {
  const name = email ?? label ?? "guest";
  const stats: [string, string][] = [
    ["Joined", DATE.format(new Date(joinedAt))],
    ["Last active", formatLastActive(daysSinceActive)],
    ["Streak", String(streak)],
    ["Days active", String(daysActive)],
    ["Answers", String(answers)],
    ["Current unit", currentUnit === null ? NONE : String(currentUnit)],
  ];
  return (
    <li className="min-w-0 rounded-lg bg-paper-2 px-4 pt-4 pb-2">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <span className="min-w-0 font-semibold break-words text-ink">{name}</span>
        <span className="text-ink-2">
          {isGuest ? "Guest" : "Saved"}
          {isBanned ? " · banned" : ""}
        </span>
      </div>
      {email !== null && label !== null ? <p className="break-words text-ink-2">{label}</p> : null}
      <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-ink-2">
        {stats.map(([term, value]) => (
          <div key={term} className="min-w-0">
            <dt>{term}</dt>
            <dd className="break-words text-ink">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-2">
        <UserActions id={id} name={personName({ email })} isBanned={isBanned} />
      </div>
    </li>
  );
}

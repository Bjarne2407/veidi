import { Tag } from "../parts/tag";
import { formatLastActive } from "./people-format";
import { personName, sortUsers, START_SORT } from "./people-sort";
import { PeopleStrip } from "./people-strip";
import { UserActions } from "./user-actions";
import type { UserRowProps } from "./user-row-props";

// The phone rows, below `lg`: name and Last active, then the 30 days and the menu. Sorted by
// Last active, newest first.
export function PeopleCards({ users }: { users: UserRowProps[] }) {
  return (
    <ul className="min-w-0 lg:hidden">
      {users.length === 0 ? (
        <li className="text-ink-2 py-3">No one matches.</li>
      ) : (
        sortUsers(users, START_SORT).map((u) => {
          const name = personName(u);
          return (
            <li key={u.id} className="border-rule min-w-0 border-t py-2 first:border-t-0">
              <div className="flex items-baseline justify-between gap-3">
                <span className="flex min-w-0 items-center gap-2">
                  <span className="min-w-0 truncate font-semibold">{name}</span>
                  {u.isBanned ? <Tag>Banned</Tag> : null}
                </span>
                <span className="text-ink-2 text-sm whitespace-nowrap">
                  {formatLastActive(u.daysSinceActive)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between gap-2">
                <span className="min-w-0">
                  <PeopleStrip days={u.days} />
                </span>
                <UserActions id={u.id} name={name} isBanned={u.isBanned} />
              </div>
            </li>
          );
        })
      )}
    </ul>
  );
}

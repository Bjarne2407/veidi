import type { AdminUser } from "@/server/admin/users";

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

// Guest to account. Better Auth's anonymous plugin calls onLinkAccount after a
// guest signs in with email, then deletes the guest user, and the delete
// cascades to event and user_settings. So the guest's rows move to the account
// first, in one transaction. A plain Error thrown here fails the sign-in (500,
// no session cookie) and the guest user is not deleted, so nothing is lost.
// Never throw an APIError here: Better Auth turns it into the response but keeps
// the new session cookie, so the user is signed in and the guest is left behind.
import { and, eq, notExists } from "drizzle-orm";

import { db } from "@/server/db/client";
import { event, userSettings } from "@/server/db/schema";

interface LinkedUsers {
  anonymousUser: { user: { id: string } };
  newUser: { user: { id: string } };
}

export async function onLinkAccount({ anonymousUser, newUser }: LinkedUsers): Promise<void> {
  const from = anonymousUser.user.id;
  const to = newUser.user.id;
  if (from === to) return;

  await db.transaction(async (tx) => {
    // event.id is the global primary key, so moving the guest's rows is the union by id.
    await tx.update(event).set({ userId: to }).where(eq(event.userId, from));
    // Settings: the guest's row moves only when the account has none. If the
    // account already has settings they stay, and the guest's row goes with the cascade.
    await tx
      .update(userSettings)
      .set({ userId: to })
      .where(
        and(
          eq(userSettings.userId, from),
          notExists(tx.select().from(userSettings).where(eq(userSettings.userId, to))),
        ),
      );
  });
}

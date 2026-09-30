import { eq } from "drizzle-orm";
import { v7 as uuidv7 } from "uuid";
import { beforeEach, describe, expect, it } from "vitest";

import { db } from "@/server/db/client";
import { event, user } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

const insertUser = (id: string) =>
  db.insert(user).values({ id, name: "Test", email: `${id}@example.com` });
const lessonEvent = (userId: string) => ({
  id: uuidv7(),
  userId,
  at: new Date(),
  offsetMin: 180,
  kind: "lesson" as const,
  ref: "u01-1",
  data: {},
});

describe("database", () => {
  beforeEach(resetDatabase);

  it("deletes a user's events with the user", async () => {
    await insertUser("u1");
    await db.insert(event).values(lessonEvent("u1"));
    await db.delete(user).where(eq(user.id, "u1"));
    expect(await db.$count(event)).toBe(0);
  });

  it("stores an event id only once", async () => {
    await insertUser("u1");
    const once = lessonEvent("u1");
    await db.insert(event).values(once);
    await db.insert(event).values(once).onConflictDoNothing();
    expect(await db.$count(event)).toBe(1);
  });

  it("rejects an unknown event kind", async () => {
    await insertUser("u1");
    const bad = { ...lessonEvent("u1"), kind: "streak" } as unknown as typeof event.$inferInsert;
    await expect(db.insert(event).values(bad)).rejects.toThrow();
  });

  it("rejects an offset outside UTC-12 to UTC+14", async () => {
    await insertUser("u1");
    await expect(
      db.insert(event).values({ ...lessonEvent("u1"), offsetMin: 841 }),
    ).rejects.toThrow();
  });
});

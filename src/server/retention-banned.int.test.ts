import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { v7 as uuidv7 } from "uuid";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as schema from "@/server/db/schema";
import { account, event, report, session, user, userSettings } from "@/server/db/schema";
import type * as Env from "@/server/env";
import { env } from "@/server/env";
import { resetDatabase } from "@/test/db";

import { retentionCutoffs, runRetention } from "./retention";

// A Brevo key whatever the machine has, and a stubbed fetch for Brevo: without
// a key nobody is warned.
vi.mock("@/server/env", async (importOriginal) => {
  const actual = await importOriginal<typeof Env>();
  return { ...actual, env: { ...actual.env, BREVO_API_KEY: "xkeysib-test" } };
});

const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);

// As in retention-job.int.test.ts: a connection away from UTC. This file covers
// bans: a banned account is never warned or deleted, a banned guest is.
const client = new Pool({
  connectionString: env.DATABASE_URL,
  options: "-c TimeZone=Pacific/Auckland",
});
const database = drizzle({ client, schema });

afterAll(async () => {
  await client.end();
});

interface Seed {
  id: string;
  isAnonymous?: boolean;
  banned: boolean | null;
  warnedAt?: Date;
}

describe("the retention job and bans", () => {
  const NOW = new Date("2026-10-01T12:00:00.000Z");
  const { warnedBefore } = retentionCutoffs(NOW);
  const DAY = 24 * 60 * 60 * 1000;
  const LONG_BEFORE = new Date("2024-01-01T00:00:00.000Z");
  const NONE = {
    guestsDeleted: 0,
    accountsWarned: 0,
    warningsFailed: 0,
    accountsDeleted: 0,
    skipped: 0,
  };

  // Brevo gets one request per mail.
  const brevo = vi.fn<typeof fetch>();
  const mailsTo = () =>
    brevo.mock.calls.map(
      ([, init]) => (JSON.parse(init?.body as string) as { to: { email: string }[] }).to[0]?.email,
    );

  // A user long inactive by every measure, with a row in every table that
  // hangs on the user.
  async function seedWithEverything({ id, isAnonymous = false, banned, warnedAt }: Seed) {
    const createdAt = LONG_BEFORE;
    await database.insert(user).values({
      id,
      name: id,
      email: `${id}@example.com`,
      isAnonymous,
      banned,
      createdAt,
      retentionWarnedAt: warnedAt,
    });
    await database.insert(session).values({
      id: `s-${id}`,
      token: `t-${id}`,
      userId: id,
      expiresAt: plus(createdAt, 1000),
      createdAt,
      updatedAt: createdAt,
    });
    await database.insert(event).values({
      id: uuidv7(),
      userId: id,
      at: createdAt,
      offsetMin: 180,
      kind: "lesson",
      ref: "u01-l1",
      data: {},
    });
    await database.insert(account).values({
      id: `a-${id}`,
      accountId: id,
      providerId: "email-otp",
      userId: id,
      createdAt,
      updatedAt: createdAt,
    });
    await database.insert(userSettings).values({ userId: id, retention: 0.9, minutes: 10 });
    await database.insert(report).values({
      userId: id,
      category: "bug",
      note: "first",
      context: { path: "/learn", appVersion: "test" },
      createdAt,
    });
  }

  // Every row that belongs to a user, by table: the owner once per row.
  async function rowsByTable() {
    const owners = (rows: { userId: string }[]) => rows.map((row) => row.userId).toSorted();
    return {
      user: await database
        .select({ id: user.id, retentionWarnedAt: user.retentionWarnedAt })
        .from(user)
        .orderBy(user.id),
      session: owners(await database.select({ userId: session.userId }).from(session)),
      account: owners(await database.select({ userId: account.userId }).from(account)),
      event: owners(await database.select({ userId: event.userId }).from(event)),
      userSettings: owners(
        await database.select({ userId: userSettings.userId }).from(userSettings),
      ),
      report: owners(await database.select({ userId: report.userId }).from(report)),
    };
  }

  const setBanned = (id: string, banned: boolean) =>
    database.update(user).set({ banned }).where(eq(user.id, id));

  beforeEach(async () => {
    await resetDatabase();
    brevo.mockReset();
    brevo.mockImplementation(() => Promise.resolve(new Response("{}", { status: 201 })));
    vi.stubGlobal("fetch", brevo);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("never warns a banned account: no mail and no mark, while the others get theirs", async () => {
    await seedWithEverything({ id: "banned", banned: true });
    await seedWithEverything({ id: "not-banned", banned: false });
    await seedWithEverything({ id: "null-banned", banned: null });

    const summary = await runRetention(database, NOW);
    const twoWeeksOn = await runRetention(database, plus(NOW, 14 * DAY));

    expect(summary).toEqual({ ...NONE, accountsWarned: 2 });
    expect(twoWeeksOn).toEqual({ ...NONE, accountsDeleted: 2 });
    expect(mailsTo()).toEqual(["not-banned@example.com", "null-banned@example.com"]);
    expect((await rowsByTable()).user).toEqual([{ id: "banned", retentionWarnedAt: null }]);
  });

  it("never deletes an account that was warned and then banned, and keeps every row of it", async () => {
    await seedWithEverything({ id: "banned", banned: true, warnedAt: warnedBefore });
    await seedWithEverything({ id: "not-banned", banned: false, warnedAt: warnedBefore });
    const before = await rowsByTable();
    expect(before.report).toEqual(["banned", "not-banned"]);

    const summary = await runRetention(database, NOW);
    const aYearOn = await runRetention(database, plus(NOW, 365 * DAY));

    expect(summary).toEqual({ ...NONE, accountsDeleted: 1 });
    expect(aYearOn).toEqual(NONE);
    expect(await rowsByTable()).toEqual({
      user: [{ id: "banned", retentionWarnedAt: warnedBefore }],
      session: ["banned"],
      account: ["banned"],
      event: ["banned"],
      userSettings: ["banned"],
      report: ["banned"],
    });
    expect(mailsTo()).toEqual([]);
  });

  it("deletes a banned guest after 30 days like any other guest", async () => {
    await seedWithEverything({ id: "banned-guest", isAnonymous: true, banned: true });

    const summary = await runRetention(database, NOW);

    expect(summary).toEqual({ ...NONE, guestsDeleted: 1 });
    expect(await rowsByTable()).toEqual({
      user: [],
      session: [],
      account: [],
      event: [],
      userSettings: [],
      report: [],
    });
  });

  it("handles an account by the normal rules again once it is unbanned", async () => {
    await seedWithEverything({ id: "unwarned", banned: true });
    await seedWithEverything({ id: "warned", banned: true, warnedAt: warnedBefore });
    expect(await runRetention(database, NOW)).toEqual(NONE);
    await setBanned("unwarned", false);
    await setBanned("warned", false);

    const summary = await runRetention(database, NOW);

    expect(summary).toEqual({ ...NONE, accountsWarned: 1, accountsDeleted: 1 });
    expect(mailsTo()).toEqual(["unwarned@example.com"]);
    expect((await rowsByTable()).user).toEqual([{ id: "unwarned", retentionWarnedAt: NOW }]);
  });
});

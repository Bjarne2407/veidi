import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";

import * as schema from "@/server/db/schema";
import { session, user } from "@/server/db/schema";
import type * as Env from "@/server/env";
import { env } from "@/server/env";
import type * as Mail from "@/server/mail";
import { retentionWarningMail, sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { RETENTION_MAX_WARNINGS, retentionCutoffs, runRetention } from "./retention";

const { CONTACT_EMAIL } = vi.hoisted(() => ({ CONTACT_EMAIL: "hello@veidi.app" }));

// No Brevo key whatever the machine has: every mail goes to the dev logger.
vi.mock("@/server/env", async (importOriginal) => {
  const actual = await importOriginal<typeof Env>();
  return { ...actual, env: { ...actual.env, BREVO_API_KEY: undefined, CONTACT_EMAIL } };
});
// The real sendMail behind a spy, so a test can make a send fail.
vi.mock("@/server/mail", async (importOriginal) => {
  const actual = await importOriginal<typeof Mail>();
  return { ...actual, sendMail: vi.fn(actual.sendMail) };
});

const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);

// As in retention-job.int.test.ts: a connection away from UTC that records its
// SQL. That file covers the deletes, this one the warning and its mail.
const queries: string[] = [];
const client = new Pool({
  connectionString: env.DATABASE_URL,
  options: "-c TimeZone=Pacific/Auckland",
});
const database = drizzle({
  client,
  schema,
  logger: { logQuery: (query: string) => void queries.push(query) },
});

afterAll(async () => {
  await client.end();
});

describe("the retention job's warning", () => {
  const NOW = new Date("2026-10-01T12:00:00.000Z");
  const { warnInactiveSince } = retentionCutoffs(NOW);
  const DAY = 24 * 60 * 60 * 1000;
  const LONG_BEFORE = new Date("2024-01-01T00:00:00.000Z");
  const NONE = {
    guestsDeleted: 0,
    accountsWarned: 0,
    warningsFailed: 0,
    accountsDeleted: 0,
    skipped: 0,
  };

  // What the dev logger printed: one console.info per mail.
  let devLogger: MockInstance<typeof console.info>;
  const loggedMails = () =>
    devLogger.mock.calls.map(([line]) => {
      const match =
        /^\[mail\] no BREVO_API_KEY, not sent\. to: (.*)\nsubject: (.*)\n([\s\S]*)$/.exec(
          String(line),
        );
      return { to: match?.[1], subject: match?.[2], text: match?.[3] };
    });
  const warningTo = (to: string, deletionDate: Date) => {
    const { subject, text } = retentionWarningMail(deletionDate, CONTACT_EMAIL);
    return { to, subject, text };
  };

  // Accounts with nothing but a sign-up date, which is then their last activity.
  const accountsSince = (createdAt: Record<string, Date>) =>
    Object.entries(createdAt).map(([id, at]) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      createdAt: at,
    }));

  const users = () =>
    database
      .select({ id: user.id, retentionWarnedAt: user.retentionWarnedAt })
      .from(user)
      .orderBy(user.id);
  const warnedAtById = async () =>
    Object.fromEntries((await users()).map((row) => [row.id, row.retentionWarnedAt] as const));

  beforeEach(async () => {
    await resetDatabase();
    vi.mocked(sendMail).mockReset();
    devLogger = vi.spyOn(console, "info").mockImplementation(() => undefined);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("warns the account at the boundary: one mail to its address naming the day 14 days on", async () => {
    await database.insert(user).values([
      ...accountsSince({
        "at-boundary": warnInactiveSince,
        "inside-boundary": plus(warnInactiveSince, 1),
      }),
      // As old as the account, and a guest: deleted, never mailed.
      ...accountsSince({ guest: warnInactiveSince }).map((row) => ({ ...row, isAnonymous: true })),
    ]);

    const summary = await runRetention(database, NOW);

    expect(summary).toEqual({ ...NONE, guestsDeleted: 1, accountsWarned: 1 });
    expect(loggedMails()).toEqual([
      {
        to: "at-boundary@example.com",
        subject: "Your Veidi account will be deleted in 2 weeks",
        text: "You haven't practiced in almost a year, so we'll delete your account and progress on October 15, 2026. To keep it, just log in once before then. Nothing else to do. Head aega!\n\nVeidi · hello@veidi.app\n",
      },
    ]);
    expect(loggedMails()).toEqual([warningTo("at-boundary@example.com", plus(NOW, 14 * DAY))]);
    expect(await warnedAtById()).toEqual({ "at-boundary": NOW, "inside-boundary": null });
  });

  it("sends no second mail when it runs again, the same day or the next", async () => {
    await database.insert(user).values(accountsSince({ "at-boundary": warnInactiveSince }));

    const first = await runRetention(database, NOW);
    const again = await runRetention(database, NOW);
    const nextDay = await runRetention(database, plus(NOW, DAY));

    expect(first).toEqual({ ...NONE, accountsWarned: 1 });
    expect(again).toEqual(NONE);
    expect(nextDay).toEqual(NONE);
    expect(loggedMails()).toHaveLength(1);
    expect(await warnedAtById()).toEqual({ "at-boundary": NOW });
  });

  it("keeps a warned account for 13 days and deletes it on the 14th, with the one mail", async () => {
    await database.insert(user).values(accountsSince({ "at-boundary": warnInactiveSince }));
    await runRetention(database, NOW);

    const day13 = await runRetention(database, plus(NOW, 13 * DAY));
    const justBefore = await runRetention(database, plus(NOW, 14 * DAY - 1));

    expect(day13).toEqual(NONE);
    expect(justBefore).toEqual(NONE);
    expect(await warnedAtById()).toEqual({ "at-boundary": NOW });

    // The moment the mail named.
    const day14 = await runRetention(database, plus(NOW, 14 * DAY));

    expect(day14).toEqual({ ...NONE, accountsDeleted: 1 });
    expect(await users()).toEqual([]);
    expect(loggedMails()).toHaveLength(1);
  });

  it("keeps a warned account that came back, and warns it again only at the next boundary", async () => {
    await database.insert(user).values(accountsSince({ "came-back": warnInactiveSince }));
    await runRetention(database, NOW);
    const BACK = plus(NOW, 2 * DAY);
    await database.insert(session).values({
      id: "s-came-back",
      token: "t-came-back",
      userId: "came-back",
      expiresAt: plus(BACK, 1000),
      createdAt: BACK,
      updatedAt: BACK,
    });
    // The first moment BACK is 12 months less 14 days ago.
    const NEXT_BOUNDARY = new Date("2027-09-19T12:00:00.000Z");
    expect(retentionCutoffs(NEXT_BOUNDARY).warnInactiveSince).toEqual(BACK);

    const whenTheMailSaid = await runRetention(database, plus(NOW, 14 * DAY));
    const justBefore = await runRetention(database, plus(NEXT_BOUNDARY, -1));

    expect(whenTheMailSaid).toEqual(NONE);
    expect(justBefore).toEqual(NONE);
    // Still there, and the old warning is left as it was.
    expect(await warnedAtById()).toEqual({ "came-back": NOW });
    expect(loggedMails()).toHaveLength(1);

    const atBoundary = await runRetention(database, NEXT_BOUNDARY);

    expect(atBoundary).toEqual({ ...NONE, accountsWarned: 1 });
    expect(loggedMails()).toEqual([
      warningTo("came-back@example.com", plus(NOW, 14 * DAY)),
      warningTo("came-back@example.com", plus(NEXT_BOUNDARY, 14 * DAY)),
    ]);
    expect(loggedMails()[1]?.text).toContain("progress on October 3, 2027. To keep");
    expect(await warnedAtById()).toEqual({ "came-back": NEXT_BOUNDARY });
  });

  it("leaves an account unwarned when its mail fails, warns the others, and logs no personal data", async () => {
    await database.insert(user).values(
      accountsSince({
        "mail-fails": plus(warnInactiveSince, -2 * DAY),
        "second-oldest": plus(warnInactiveSince, -DAY),
        "third-oldest": warnInactiveSince,
      }),
    );
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    // Longest inactive first: the first send is the one that fails.
    vi.mocked(sendMail).mockRejectedValueOnce(new Error("Brevo rejected the mail: HTTP 500"));

    const summary = await runRetention(database, NOW);

    expect(summary).toEqual({ ...NONE, accountsWarned: 2, warningsFailed: 1 });
    expect(vi.mocked(sendMail).mock.calls.map(([mail]) => mail.to)).toEqual([
      "mail-fails@example.com",
      "second-oldest@example.com",
      "third-oldest@example.com",
    ]);
    expect(await warnedAtById()).toEqual({
      "mail-fails": null,
      "second-oldest": NOW,
      "third-oldest": NOW,
    });
    expect(logged.mock.calls).toEqual([
      [expect.any(String), { reason: "Brevo rejected the mail: HTTP 500" }],
    ]);
    expect(JSON.stringify(logged.mock.calls)).not.toMatch(/mail-fails|example\.com/);

    // The next day it is tried again, and only it.
    const TOMORROW = plus(NOW, DAY);
    devLogger.mockClear();

    const nextDay = await runRetention(database, TOMORROW);

    expect(nextDay).toEqual({ ...NONE, accountsWarned: 1 });
    expect(loggedMails()).toEqual([warningTo("mail-fails@example.com", plus(TOMORROW, 14 * DAY))]);
    expect(await warnedAtById()).toMatchObject({ "mail-fails": TOMORROW });
  });

  it("never deletes an account whose mail keeps failing", async () => {
    await database.insert(user).values(accountsSince({ "mail-fails": LONG_BEFORE }));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(sendMail).mockRejectedValue(new Error("Brevo rejected the mail: HTTP 500"));

    const first = await runRetention(database, NOW);
    const aMonthOn = await runRetention(database, plus(NOW, 30 * DAY));

    expect(first).toEqual({ ...NONE, warningsFailed: 1 });
    expect(aMonthOn).toEqual({ ...NONE, warningsFailed: 1 });
    expect(await warnedAtById()).toEqual({ "mail-fails": null });
  });

  it("warns up to the cap in a run, longest inactive first, and the rest on the next run", async () => {
    const seeded = accountsSince(
      Object.fromEntries(
        Array.from({ length: RETENTION_MAX_WARNINGS + 2 }, (_, index) => [
          `a${String(index).padStart(4, "0")}`,
          // a0000 has been away longest.
          plus(warnInactiveSince, index - RETENTION_MAX_WARNINGS - 2),
        ]),
      ),
    );
    await database.insert(user).values(seeded);
    queries.length = 0;

    const first = await runRetention(database, NOW);

    expect(first).toEqual({ ...NONE, accountsWarned: RETENTION_MAX_WARNINGS });
    expect(loggedMails().map((mail) => mail.to)).toEqual(
      seeded.slice(0, RETENTION_MAX_WARNINGS).map((person) => person.email),
    );
    // One select per rule, so one batch of warnings, and nothing written but
    // each warned account's mark.
    expect(queries.filter((query) => query.startsWith("select "))).toHaveLength(3);
    const writes = queries.filter((query) => !query.startsWith("select "));
    expect(writes).toHaveLength(RETENTION_MAX_WARNINGS);
    // updated_at is the schema's own: Drizzle sets it on every update of a user.
    for (const write of writes) {
      expect(write).toBe(
        'update "user" set "updated_at" = $1, "retention_warned_at" = $2 where "user"."id" = $3',
      );
    }
    const unwarned = (await users()).filter((row) => row.retentionWarnedAt === null);
    expect(unwarned.map((row) => row.id)).toEqual(
      seeded.slice(RETENTION_MAX_WARNINGS).map((person) => person.id),
    );
    devLogger.mockClear();

    const second = await runRetention(database, NOW);

    expect(second).toEqual({ ...NONE, accountsWarned: 2 });
    expect(loggedMails().map((mail) => mail.to)).toEqual(
      seeded.slice(RETENTION_MAX_WARNINGS).map((person) => person.email),
    );
    expect(await runRetention(database, NOW)).toEqual(NONE);
  });
});

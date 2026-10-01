import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as schema from "@/server/db/schema";
import { session, user } from "@/server/db/schema";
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

// As in retention-warning.int.test.ts: a connection away from UTC. This file
// covers a login that left no session row: sign-out deletes the row, and only
// user.last_seen_at still says the user was there (auth/last-seen.int.test.ts
// covers the stamp itself).
const client = new Pool({
  connectionString: env.DATABASE_URL,
  options: "-c TimeZone=Pacific/Auckland",
});
const database = drizzle({ client, schema });

afterAll(async () => {
  await client.end();
});

describe("the retention job after a login that left no session row", () => {
  const NOW = new Date("2026-10-01T12:00:00.000Z");
  const { warnInactiveSince } = retentionCutoffs(NOW);
  const DAY = 24 * 60 * 60 * 1000;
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

  // Accounts with nothing but a sign-up date, warned in a first run at NOW.
  async function warnAtNow(...ids: string[]) {
    await database.insert(user).values(
      ids.map((id) => ({
        id,
        name: id,
        email: `${id}@example.com`,
        createdAt: warnInactiveSince,
      })),
    );
    expect(await runRetention(database, NOW)).toEqual({ ...NONE, accountsWarned: ids.length });
    brevo.mockClear();
  }

  const loggedInAndOut = (id: string, at: Date) =>
    database.update(user).set({ lastSeenAt: at }).where(eq(user.id, id));

  const users = () =>
    database
      .select({ id: user.id, retentionWarnedAt: user.retentionWarnedAt })
      .from(user)
      .orderBy(user.id);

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

  it("keeps a warned account that logged in and out again, and deletes its twin that did not", async () => {
    await warnAtNow("back-on-day-4", "never-back");
    await loggedInAndOut("back-on-day-4", plus(NOW, 4 * DAY));
    expect(await database.select().from(session)).toEqual([]);

    // The moment the mail named.
    const day14 = await runRetention(database, plus(NOW, 14 * DAY));

    expect(day14).toEqual({ ...NONE, accountsDeleted: 1 });
    expect(await users()).toEqual([{ id: "back-on-day-4", retentionWarnedAt: NOW }]);
    expect(mailsTo()).toEqual([]);
  });

  it("gives a full new period after the login: no mail the next day, the next one a year on", async () => {
    await warnAtNow("came-back");
    const BACK = plus(NOW, 2 * DAY);
    await loggedInAndOut("came-back", BACK);
    // The first moment BACK is 12 months less 14 days ago.
    const NEXT_BOUNDARY = new Date("2027-09-19T12:00:00.000Z");
    expect(retentionCutoffs(NEXT_BOUNDARY).warnInactiveSince).toEqual(BACK);

    const nextDay = await runRetention(database, plus(BACK, DAY));
    const whenTheMailSaid = await runRetention(database, plus(NOW, 14 * DAY));
    const justBefore = await runRetention(database, plus(NEXT_BOUNDARY, -1));

    expect([nextDay, whenTheMailSaid, justBefore]).toEqual([NONE, NONE, NONE]);
    expect(mailsTo()).toEqual([]);
    // Still there, and the old warning is left as it was.
    expect(await users()).toEqual([{ id: "came-back", retentionWarnedAt: NOW }]);

    const atBoundary = await runRetention(database, NEXT_BOUNDARY);
    const twoWeeksOn = await runRetention(database, plus(NEXT_BOUNDARY, 14 * DAY));

    expect(atBoundary).toEqual({ ...NONE, accountsWarned: 1 });
    expect(mailsTo()).toEqual(["came-back@example.com"]);
    expect(twoWeeksOn).toEqual({ ...NONE, accountsDeleted: 1 });
  });
});

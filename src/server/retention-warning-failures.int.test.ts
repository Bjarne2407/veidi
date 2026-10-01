import { DrizzleQueryError } from "drizzle-orm";
import { drizzle } from "drizzle-orm/node-postgres";
import { Pool } from "pg";
import { afterAll, afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import * as schema from "@/server/db/schema";
import { user } from "@/server/db/schema";
import type * as Env from "@/server/env";
import { env } from "@/server/env";
import type * as Mail from "@/server/mail";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { retentionCutoffs, runRetention } from "./retention";

// The Brevo key is the test's to set, whatever the machine has.
const mailEnv = vi.hoisted(() => ({ BREVO_API_KEY: undefined as string | undefined }));
vi.mock("@/server/env", async (importOriginal) => {
  const actual = await importOriginal<typeof Env>();
  return {
    ...actual,
    env: {
      ...actual.env,
      get BREVO_API_KEY() {
        return mailEnv.BREVO_API_KEY;
      },
    },
  };
});
// The real sendMail behind a spy, to see whether it was called at all.
vi.mock("@/server/mail", async (importOriginal) => {
  const actual = await importOriginal<typeof Mail>();
  return { ...actual, sendMail: vi.fn(actual.sendMail) };
});

const plus = (date: Date, ms: number) => new Date(date.getTime() + ms);

// As in retention-warning.int.test.ts: a connection away from UTC. This file
// covers what that one leaves out: no Brevo key, a mark that fails after its
// mail, and a send that fails with something that is no Error.
const client = new Pool({
  connectionString: env.DATABASE_URL,
  options: "-c TimeZone=Pacific/Auckland",
});
const database = drizzle({ client, schema });

afterAll(async () => {
  await client.end();
});

describe("the retention job when a warning can't be sent or marked", () => {
  const NOW = new Date("2026-10-01T12:00:00.000Z");
  const { warnInactiveSince, warnedBefore } = retentionCutoffs(NOW);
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

  // Three accounts due a warning, "first" inactive longest, and one whose
  // warning is 14 days old: due to be deleted.
  async function seed() {
    const account = (id: string, createdAt: Date) => ({
      id,
      name: id,
      email: `${id}@example.com`,
      createdAt,
    });
    await database
      .insert(user)
      .values([
        account("first", plus(warnInactiveSince, -2 * DAY)),
        account("second", plus(warnInactiveSince, -DAY)),
        account("third", warnInactiveSince),
        { ...account("warned-before", LONG_BEFORE), retentionWarnedAt: warnedBefore },
      ]);
  }

  const warnedAtById = async () =>
    Object.fromEntries(
      (
        await database.select({ id: user.id, retentionWarnedAt: user.retentionWarnedAt }).from(user)
      ).map((row) => [row.id, row.retentionWarnedAt] as const),
    );

  beforeEach(async () => {
    await resetDatabase();
    mailEnv.BREVO_API_KEY = "xkeysib-test";
    vi.mocked(sendMail).mockReset();
    brevo.mockReset();
    brevo.mockImplementation(() => Promise.resolve(new Response("{}", { status: 201 })));
    vi.stubGlobal("fetch", brevo);
  });
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("without a Brevo key mails and marks nobody, counts everyone due as failed, and still deletes", async () => {
    await seed();
    mailEnv.BREVO_API_KEY = undefined;
    const info = vi.spyOn(console, "info").mockImplementation(() => undefined);
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);

    const summary = await runRetention(database, NOW);

    expect(summary).toEqual({ ...NONE, warningsFailed: 3, accountsDeleted: 1 });
    expect(sendMail).not.toHaveBeenCalled();
    expect(brevo).not.toHaveBeenCalled();
    // The dev logger would have printed the addresses.
    expect(info).not.toHaveBeenCalled();
    expect(logged.mock.calls).toEqual([
      ["[retention] no BREVO_API_KEY, nobody warned", { due: 3 }],
    ]);
    expect(await warnedAtById()).toEqual({ first: null, second: null, third: null });

    // Nobody was marked, so nobody goes unmailed: two weeks on they are still
    // there, and with a key they get their mail.
    const twoWeeksOn = await runRetention(database, plus(NOW, 14 * DAY));
    mailEnv.BREVO_API_KEY = "xkeysib-test";
    const withKey = await runRetention(database, plus(NOW, 15 * DAY));

    expect(twoWeeksOn).toEqual({ ...NONE, warningsFailed: 3 });
    expect(withKey).toEqual({ ...NONE, accountsWarned: 3 });
    expect(mailsTo()).toEqual(["first@example.com", "second@example.com", "third@example.com"]);
  });

  it("goes on when a mark fails after its mail: the others are warned, deletes still run, and the next run mails again", async () => {
    await seed();
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const failed = new DrizzleQueryError(
      'update "user" set "retention_warned_at" = $1 where "user"."id" = $2',
      [NOW.toISOString(), "first"],
      new Error("Connection terminated unexpectedly"),
    );
    // A database whose first update rejects.
    let updates = 0;
    const failingOnce = new Proxy(database, {
      get(target, property) {
        if (property !== "update") return Reflect.get(target, property, target) as unknown;
        return (table: typeof user) => {
          updates += 1;
          if (updates > 1) return target.update(table);
          return { set: () => ({ where: () => Promise.reject(failed) }) };
        };
      },
    });

    const summary = await runRetention(failingOnce, NOW);

    expect(summary).toEqual({ ...NONE, accountsWarned: 2, warningsFailed: 1, accountsDeleted: 1 });
    expect(mailsTo()).toEqual(["first@example.com", "second@example.com", "third@example.com"]);
    expect(await warnedAtById()).toEqual({ first: null, second: NOW, third: NOW });
    // The driver's reason, not Drizzle's message with the id in it.
    expect(logged.mock.calls).toEqual([
      [expect.any(String), { reason: "Connection terminated unexpectedly" }],
    ]);
    expect(JSON.stringify(logged.mock.calls)).not.toMatch(/first|example\.com/);

    brevo.mockClear();
    const TOMORROW = plus(NOW, DAY);

    const nextDay = await runRetention(database, TOMORROW);

    expect(nextDay).toEqual({ ...NONE, accountsWarned: 1 });
    expect(mailsTo()).toEqual(["first@example.com"]);
    expect(await warnedAtById()).toEqual({ first: TOMORROW, second: NOW, third: NOW });
  });

  it("logs unknown as the reason when a send fails with something that is no Error", async () => {
    await seed();
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);
    brevo.mockRejectedValueOnce("first@example.com refused");

    const summary = await runRetention(database, NOW);

    expect(summary).toEqual({ ...NONE, accountsWarned: 2, warningsFailed: 1, accountsDeleted: 1 });
    expect(logged.mock.calls).toEqual([[expect.any(String), { reason: "unknown" }]]);
    expect(await warnedAtById()).toEqual({ first: null, second: NOW, third: NOW });
  });
});

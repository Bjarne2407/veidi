import { asc, eq, inArray } from "drizzle-orm";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { db } from "@/server/db/client";
import { event, rateLimit, user, userSettings } from "@/server/db/schema";
import { sendMail } from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { addressKeys } from "./rate-limit";
import { setSignupMode } from "./test-helpers";

vi.mock("@/server/mail", () => ({ sendMail: vi.fn().mockResolvedValue(undefined) }));

const ORIGIN = "http://localhost:3000";
const EMAIL = "learner@example.com";
const GUEST_EVENTS = 5;

// Each request gets its own IP so Better Auth's per-IP limits stay out of the way.
let requestCount = 0;

function post(path: string, body: unknown, cookie?: string) {
  requestCount += 1;
  const headers = new Headers({
    origin: ORIGIN,
    "content-type": "application/json",
    "cf-connecting-ip": `10.0.1.${requestCount}`,
  });
  if (cookie) headers.set("cookie", cookie);
  return auth.handler(
    new Request(`${ORIGIN}/api/auth/${path}`, {
      method: "POST",
      headers,
      body: JSON.stringify(body),
    }),
  );
}

function sessionCookie(res: Response): string | undefined {
  return res.headers
    .getSetCookie()
    .find((c) => c.startsWith("__Secure-better-auth.session_token="))
    ?.split(";")[0];
}

async function signInGuest(): Promise<{ id: string; cookie: string }> {
  const res = await post("sign-in/anonymous", {});
  expect(res.status).toBe(200);
  const cookie = sessionCookie(res) ?? "";
  const body = (await res.json()) as { user: { id: string } };
  return { id: body.user.id, cookie };
}

// The 60 s wait between two codes for one address is over. The rule itself is
// covered in rate-limit.int.test.ts.
async function endSendWait(email: string): Promise<void> {
  await db.delete(rateLimit).where(eq(rateLimit.key, (await addressKeys(email)).minute));
}

// Requests a code for EMAIL and returns it.
async function requestCode(): Promise<string> {
  await endSendWait(EMAIL);
  vi.mocked(sendMail).mockClear();
  const sent = await post("email-otp/send-verification-otp", { email: EMAIL, type: "sign-in" });
  expect(sent.status).toBe(200);
  const text = vi.mocked(sendMail).mock.calls[0]?.[0].text ?? "";
  return /\b(\d{6})\b/.exec(text)?.[1] ?? "";
}

// Requests a code for EMAIL and signs in with it, as the guest when a cookie is given.
async function signInWithEmail(cookie?: string): Promise<Response> {
  const otp = await requestCode();
  return post("sign-in/email-otp", { email: EMAIL, otp }, cookie);
}

async function accountId(): Promise<string> {
  const [row] = await db.select({ id: user.id }).from(user).where(eq(user.email, EMAIL));
  expect(row).toBeDefined();
  return row?.id ?? "";
}

type EventRow = typeof event.$inferSelect;

// One "time" event per entry, at the given instant and device offset.
async function insertEvents(
  userId: string,
  specs: readonly { at: Date; offsetMin: number }[],
): Promise<string[]> {
  const rows = specs.map(({ at, offsetMin }, i) => ({
    id: crypto.randomUUID(),
    userId,
    at,
    offsetMin,
    kind: "time" as const,
    ref: "session",
    data: { ms: 60_000 + i },
  }));
  await db.insert(event).values(rows);
  return rows.map((r) => r.id);
}

function addEvents(userId: string, count: number): Promise<string[]> {
  return insertEvents(
    userId,
    Array.from({ length: count }, (_, i) => ({
      at: new Date(Date.UTC(2026, 8, 1, 12, i)),
      offsetMin: 180,
    })),
  );
}

// Every column but the owner, sorted by id, to compare rows across a move.
function withoutOwner(rows: readonly EventRow[]) {
  return rows.map(({ userId: _userId, ...rest }) => rest).sort((a, b) => a.id.localeCompare(b.id));
}

function byId(rows: readonly EventRow[]) {
  return [...rows].sort((a, b) => a.id.localeCompare(b.id));
}

async function eventsOf(userId: string) {
  return db.select().from(event).where(eq(event.userId, userId));
}

describe("linking a guest to an account", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.restoreAllMocks();
  });

  it("keeps every guest event after sign-in deletes the guest user", async () => {
    const guest = await signInGuest();
    const ids = await addEvents(guest.id, GUEST_EVENTS);
    const before = await db.select().from(event).where(inArray(event.id, ids));
    expect(before).toHaveLength(GUEST_EVENTS);

    const res = await signInWithEmail(guest.cookie);
    expect(res.status).toBe(200);
    const accountUserId = await accountId();
    expect(accountUserId).not.toBe(guest.id);

    // Better Auth really deleted the guest, so the cascade had its chance.
    expect(await db.select().from(user).where(eq(user.id, guest.id))).toHaveLength(0);

    const after = await db.select().from(event).where(inArray(event.id, ids));
    expect(after).toHaveLength(GUEST_EVENTS);
    expect(after.every((e) => e.userId === accountUserId)).toBe(true);
    expect(withoutOwner(after)).toEqual(withoutOwner(before));
    expect(await eventsOf(accountUserId)).toHaveLength(GUEST_EVENTS);
  });

  it("moves the guest's settings when the account has none", async () => {
    const guest = await signInGuest();
    await db.insert(userSettings).values({ userId: guest.id, retention: 0.85, minutes: 10 });

    expect((await signInWithEmail(guest.cookie)).status).toBe(200);
    const accountUserId = await accountId();

    const rows = await db.select().from(userSettings);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: accountUserId, retention: 0.85, minutes: 10 });
  });

  it("keeps the account's settings and drops the guest's when both exist", async () => {
    expect((await signInWithEmail()).status).toBe(200);
    const accountUserId = await accountId();
    await db.insert(userSettings).values({ userId: accountUserId, retention: 0.9, minutes: 15 });

    const guest = await signInGuest();
    await db.insert(userSettings).values({ userId: guest.id, retention: 0.8, minutes: 5 });

    expect((await signInWithEmail(guest.cookie)).status).toBe(200);

    const rows = await db.select().from(userSettings);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ userId: accountUserId, retention: 0.9, minutes: 15 });
  });

  it("fails the sign-in and keeps the guest with its events when the move fails", async () => {
    const guest = await signInGuest();
    const ids = await addEvents(guest.id, GUEST_EVENTS);
    // The code send counts its network in a transaction of its own, so the code
    // is requested first: the transaction that fails is the move.
    const otp = await requestCode();
    vi.spyOn(db, "transaction").mockRejectedValueOnce(new Error("connection lost"));

    const res = await post("sign-in/email-otp", { email: EMAIL, otp }, guest.cookie);
    expect(res.status).toBe(500);
    expect(sessionCookie(res)).toBeUndefined();

    expect(await db.select().from(user).where(eq(user.id, guest.id))).toHaveLength(1);
    expect(await eventsOf(guest.id)).toHaveLength(GUEST_EVENTS);
    expect(await db.select().from(event).where(inArray(event.id, ids))).toHaveLength(GUEST_EVENTS);
  });
});

describe("linking a guest into an account that already has events", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    vi.restoreAllMocks();
  });

  // Signs in once with email so the account exists, then gives it events.
  async function accountWith(specs: readonly { at: Date; offsetMin: number }[]) {
    expect((await signInWithEmail()).status).toBe(200);
    const id = await accountId();
    await insertEvents(id, specs);
    return { id, rows: await eventsOf(id) };
  }

  // Links the guest and checks the union: every id once, the account's rows
  // untouched, the guest's rows moved unchanged. Returns the account's events.
  async function linkAndCheckUnion(
    account: { id: string; rows: EventRow[] },
    guest: { id: string; cookie: string; rows: EventRow[] },
  ): Promise<EventRow[]> {
    expect((await signInWithEmail(guest.cookie)).status).toBe(200);
    expect(await db.select().from(user).where(eq(user.id, guest.id))).toHaveLength(0);

    const after = await eventsOf(account.id);
    const ids = after.map((e) => e.id);
    expect(ids).toHaveLength(account.rows.length + guest.rows.length);
    expect(new Set(ids).size).toBe(ids.length);

    const accountIds = new Set(account.rows.map((e) => e.id));
    expect(byId(after.filter((e) => accountIds.has(e.id)))).toEqual(byId(account.rows));
    expect(withoutOwner(after.filter((e) => !accountIds.has(e.id)))).toEqual(
      withoutOwner(guest.rows),
    );
    return after;
  }

  it("unions a guest history that starts after the account's", async () => {
    const account = await accountWith(
      Array.from({ length: 3 }, (_, i) => ({
        at: new Date(Date.UTC(2026, 7, 20, 18, i)),
        offsetMin: 180,
      })),
    );
    const guest = await signInGuest();
    await addEvents(guest.id, GUEST_EVENTS);
    const guestRows = await eventsOf(guest.id);

    await linkAndCheckUnion(account, { ...guest, rows: guestRows });
  });

  it("unions histories that interleave in time and keeps replay order by at", async () => {
    const day = Date.UTC(2026, 8, 1, 8, 0);
    const minute = 60_000;
    // Account on even minutes from a Tallinn device, guest on odd minutes from Berlin.
    const account = await accountWith(
      Array.from({ length: 4 }, (_, i) => ({ at: new Date(day + 2 * i * minute), offsetMin: 180 })),
    );
    const guest = await signInGuest();
    await insertEvents(
      guest.id,
      Array.from({ length: 4 }, (_, i) => ({
        at: new Date(day + (2 * i + 1) * minute),
        offsetMin: 120,
      })),
    );
    const guestRows = await eventsOf(guest.id);

    await linkAndCheckUnion(account, { ...guest, rows: guestRows });

    const replay = await db
      .select()
      .from(event)
      .where(eq(event.userId, account.id))
      .orderBy(asc(event.at));
    expect(replay.map((e) => e.at.getTime())).toEqual(
      Array.from({ length: 8 }, (_, i) => day + i * minute),
    );
    expect(replay.map((e) => e.offsetMin)).toEqual([180, 120, 180, 120, 180, 120, 180, 120]);
  });

  it("leaves the account's events untouched when the guest has none", async () => {
    const account = await accountWith(
      Array.from({ length: 3 }, (_, i) => ({
        at: new Date(Date.UTC(2026, 7, 20, 18, i)),
        offsetMin: 180,
      })),
    );
    const guest = await signInGuest();

    await linkAndCheckUnion(account, { ...guest, rows: [] });
    expect(await db.select().from(event)).toHaveLength(account.rows.length);
  });
});

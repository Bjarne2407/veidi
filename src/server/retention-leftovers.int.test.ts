import type { PgTable } from "drizzle-orm/pg-core";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { auth } from "@/server/auth";
import { addressKeys } from "@/server/auth/rate-limit";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { rateLimit, user, verification } from "@/server/db/schema";
import type * as Mail from "@/server/mail";
import { resetDatabase } from "@/test/db";

import { retentionCutoffs, runRetention } from "./retention";

// The codes are asked for through Better Auth, so the rows are the ones its
// writers store. No mail leaves: nobody here is due a warning either.
vi.mock("@/server/mail", async (importActual) => ({
  ...(await importActual<typeof Mail>()),
  sendMail: vi.fn().mockResolvedValue(undefined),
}));

const ORIGIN = "http://localhost:3000";
const NOW = new Date("2026-10-01T12:00:00.000Z");
const { guestInactiveSince, warnedBefore } = retentionCutoffs(NOW);
const LONG_BEFORE = new Date("2024-01-01T00:00:00.000Z");

// Each request gets its own IP so Better Auth's per-IP limits stay out of the way.
let requestCount = 0;

// Asks for a sign-in code and leaves it unused: a send counter and a pending code.
async function requestCode(email: string) {
  requestCount += 1;
  const res = await auth.handler(
    new Request(`${ORIGIN}/api/auth/email-otp/send-verification-otp`, {
      method: "POST",
      headers: {
        origin: ORIGIN,
        "content-type": "application/json",
        "cf-connecting-ip": `10.3.0.${requestCount}`,
      },
      body: JSON.stringify({ email, type: "sign-in" }),
    }),
  );
  expect(res.status).toBe(200);
}

// A send counter's key is a hash of the address: the three keys of each address, sorted.
async function counterKeys(emails: readonly string[]): Promise<string[]> {
  const keys = await Promise.all(
    emails.map(async (email) => Object.values(await addressKeys(email))),
  );
  return keys.flat().sort();
}

// The two tables that hold rows about an email without a foreign key to the user.
async function rowsNamingAnEmail() {
  const limits = await db.select({ key: rateLimit.key }).from(rateLimit);
  const codes = await db.select({ identifier: verification.identifier }).from(verification);
  return {
    rateLimit: limits
      .map((row) => row.key)
      .filter((key) => key.startsWith("addr-"))
      .sort(),
    verification: codes.map((row) => row.identifier).sort(),
  };
}

describe("the retention job and the rows that name a deleted user's email", () => {
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
  });

  it("removes the send counter and the pending code of a deleted account and a deleted guest, and nobody else's", async () => {
    await db.insert(user).values([
      // Warned 14 days ago and away since: due.
      {
        id: "away",
        name: "away",
        email: "away@example.com",
        createdAt: LONG_BEFORE,
        retentionWarnedAt: warnedBefore,
      },
      {
        id: "guest",
        name: "guest",
        email: "temp-guest@example.com",
        isAnonymous: true,
        createdAt: guestInactiveSince,
      },
      { id: "here", name: "here", email: "here@example.com", createdAt: NOW },
    ]);
    // The last two are nobody's account and contain the deleted address.
    const kept = ["here@example.com", "xaway@example.com", "away@example.com.ee"];
    for (const email of ["away@example.com", "temp-guest@example.com", ...kept]) {
      await requestCode(email);
    }
    expect(await rowsNamingAnEmail()).toEqual({
      rateLimit: await counterKeys(["away@example.com", "temp-guest@example.com", ...kept]),
      verification: [
        "sign-in-otp-away@example.com",
        "sign-in-otp-away@example.com.ee",
        "sign-in-otp-here@example.com",
        "sign-in-otp-temp-guest@example.com",
        "sign-in-otp-xaway@example.com",
      ],
    });

    const summary = await runRetention(db, NOW);

    expect(summary).toMatchObject({ guestsDeleted: 1, accountsDeleted: 1 });
    expect(await db.select({ id: user.id }).from(user)).toEqual([{ id: "here" }]);
    expect(await rowsNamingAnEmail()).toEqual({
      rateLimit: await counterKeys(kept),
      verification: [
        "sign-in-otp-away@example.com.ee",
        "sign-in-otp-here@example.com",
        "sign-in-otp-xaway@example.com",
      ],
    });
  });

  it("keeps the users when the rows naming their emails cannot be deleted, so the next run takes both", async () => {
    await db.insert(user).values({
      id: "away",
      name: "away",
      email: "away@example.com",
      createdAt: LONG_BEFORE,
      retentionWarnedAt: warnedBefore,
    });
    await requestCode("away@example.com");
    const before = await rowsNamingAnEmail();
    type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];
    // A database whose delete of pending codes fails, after the users and the counters went.
    const failing = new Proxy(db, {
      get(target, property) {
        if (property !== "transaction") return Reflect.get(target, property, target) as unknown;
        return (run: (tx: Transaction) => Promise<unknown>) =>
          target.transaction((tx) => {
            const broken = new Proxy(tx, {
              get(inner, key) {
                if (key !== "delete") return Reflect.get(inner, key, inner) as unknown;
                return (table: PgTable) => {
                  if (table !== verification) return inner.delete(table);
                  return { where: () => Promise.reject(new Error("connection lost")) };
                };
              },
            });
            return run(broken);
          });
      },
    });

    await expect(runRetention(failing, NOW)).rejects.toThrow("connection lost");

    expect(await db.select({ id: user.id }).from(user)).toEqual([{ id: "away" }]);
    expect(await rowsNamingAnEmail()).toEqual(before);

    expect(await runRetention(db, NOW)).toMatchObject({ accountsDeleted: 1 });
    expect(await db.select({ id: user.id }).from(user)).toEqual([]);
    expect(await rowsNamingAnEmail()).toEqual({ rateLimit: [], verification: [] });
  });
});

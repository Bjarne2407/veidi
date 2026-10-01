import { eq } from "drizzle-orm";
import { beforeEach, describe, expect, it } from "vitest";

import { userWithCookie } from "@/server/admin/test-helpers";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { userSettings } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { PUT } from "./route";

const VALID = JSON.stringify({ minutes: 5, retention: 0.8 });

function send(cookie: string, body: string, headers: Record<string, string> = {}) {
  return PUT(
    new Request("http://localhost:3000/api/settings", {
      method: "PUT",
      headers: { "content-type": "application/json", cookie, ...headers },
      body,
    }),
  );
}

async function expectRefused(res: Response) {
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "bad_request" });
  expect(await db.select().from(userSettings).where(eq(userSettings.userId, "u1"))).toHaveLength(0);
}

describe("PUT /api/settings body", () => {
  let cookie = "";
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    cookie = await userWithCookie("u1", "u1@example.com");
  });

  describe("size", () => {
    // Valid JSON of 20 KiB: JSON.parse ignores trailing spaces.
    const big = VALID.padEnd(20 * 1024, " ");

    it.each([
      ["no Content-Length", {}],
      ["a true Content-Length", { "content-length": String(big.length) }],
      ["a Content-Length that lies", { "content-length": "10" }],
    ])(
      "answers 400 for 20 KiB of valid settings sent with %s and stores nothing",
      async (_n, h) => {
        await expectRefused(await send(cookie, big, h));
      },
    );
  });
});

import { v7 as uuidv7 } from "uuid";
import { beforeEach, describe, expect, it } from "vitest";

import { MAX_EVENTS_PER_BATCH } from "@/contracts/api";
import { MAX_TYPED_ANSWER_LENGTH } from "@/contracts/events";
import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { event } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { POST } from "./route";
import { lesson, userWithCookie } from "./route.fixture";

// Written out, not imported: a change of either cap should be a change here too.
const CAP_BYTES = 512 * 1024;
const MAX_REF_LENGTH = 64;

const bytes = (text: string) => new TextEncoder().encode(text).length;

// Valid JSON of exactly `size` bytes: JSON.parse ignores trailing spaces.
const padded = (body: unknown, size: number) => JSON.stringify(body).padEnd(size, " ");

function send(cookie: string, body: string, contentLength?: string) {
  return POST(
    new Request("http://localhost:3000/api/events", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        cookie,
        "x-veidi-user": "u1",
        ...(contentLength === undefined ? {} : { "content-length": contentLength }),
      },
      body,
    }),
  );
}

async function expectRefused(res: Response) {
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "bad_request" });
  expect(await db.select().from(event)).toHaveLength(0);
}

describe("POST /api/events body and ref size", () => {
  let cookie = "";
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    ({ cookie } = await userWithCookie("u1", "u1@example.com"));
  });

  const bigRef = JSON.stringify({ events: [lesson({ ref: "a".repeat(600 * 1024) })] });

  it.each([
    ["no Content-Length", undefined],
    ["a true Content-Length", String(bytes(bigRef))],
    ["a Content-Length that lies", "10"],
    ["a Content-Length that is not a number", "many"],
  ])("answers 400 for a 600 KiB ref sent with %s and stores nothing", async (_name, length) => {
    await expectRefused(await send(cookie, bigRef, length));
  });

  it("accepts valid events in a body of exactly the cap", async () => {
    const body = padded({ events: [lesson(), lesson()] }, CAP_BYTES);
    expect(bytes(body)).toBe(CAP_BYTES);
    const res = await send(cookie, body, String(CAP_BYTES));
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ inserted: 2 });
  });

  it("answers 400 for valid events in a body one byte over the cap", async () => {
    await expectRefused(await send(cookie, padded({ events: [lesson()] }, CAP_BYTES + 1)));
  });

  it("accepts a full batch of the longest answers in three-byte characters", async () => {
    const events = Array.from({ length: MAX_EVENTS_PER_BATCH }, () => ({
      id: uuidv7(),
      at: Date.now() - 1000,
      offsetMin: 180,
      kind: "answer",
      ref: "w-tere",
      data: {
        mode: "produce",
        result: "wrong",
        rating: 1,
        ms: 123_456,
        answer: "あ".repeat(MAX_TYPED_ANSWER_LENGTH),
      },
    }));
    const body = JSON.stringify({ events });
    // Room to spare: such a batch is about two thirds of the cap.
    expect(bytes(body)).toBeLessThan(CAP_BYTES * 0.7);
    const res = await send(cookie, body);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ inserted: MAX_EVENTS_PER_BATCH });
  });

  it("answers 400 for a ref one character over the length cap in a small body", async () => {
    const events = [lesson(), lesson({ ref: "a".repeat(MAX_REF_LENGTH + 1) })];
    await expectRefused(await send(cookie, JSON.stringify({ events })));
  });

  it("accepts a ref of exactly the length cap", async () => {
    const res = await send(
      cookie,
      JSON.stringify({ events: [lesson({ ref: "a".repeat(MAX_REF_LENGTH) })] }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ inserted: 1 });
  });
});

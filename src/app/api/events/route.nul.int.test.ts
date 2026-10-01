import { v7 as uuidv7 } from "uuid";
import { beforeEach, describe, expect, it } from "vitest";

import { setSignupMode } from "@/server/auth/test-helpers";
import { db } from "@/server/db/client";
import { event } from "@/server/db/schema";
import { resetDatabase } from "@/test/db";

import { lesson, post, userWithCookie } from "./route.fixture";

const NUL = "\u0000";

function answer(typed: string) {
  return {
    id: uuidv7(),
    at: Date.now() - 1000,
    offsetMin: 180,
    kind: "answer",
    ref: "w-tere",
    data: { mode: "produce", result: "wrong", rating: 1, ms: 1200, answer: typed },
  };
}

async function expectRefused(res: Response) {
  expect(res.status).toBe(400);
  expect(await res.json()).toEqual({ error: "bad_request" });
  expect(await db.select().from(event)).toHaveLength(0);
}

// Postgres refuses U+0000 in text and jsonb: without a check the insert throws, the answer
// is a 500 and the client retries the same batch for ever.
describe("POST /api/events with a NUL character", () => {
  let cookie = "";
  beforeEach(async () => {
    await resetDatabase();
    await setSignupMode("public");
    ({ cookie } = await userWithCookie("u1", "u1@example.com"));
  });

  it("answers 400 for a typed answer with an escaped NUL and stores none of the batch", async () => {
    const body = JSON.stringify({ events: [lesson(), answer(`te${NUL}re`)] });
    expect(body).toContain(String.raw`te\u0000re`);
    await expectRefused(await post(cookie, body));
  });

  it("answers 400 for the same batch sent as the text/plain keepalive flush", async () => {
    const body = JSON.stringify({ events: [lesson(), answer(NUL)] });
    await expectRefused(await post(cookie, body, "text/plain"));
  });

  it("answers 400 for a raw NUL byte in the body", async () => {
    const body = JSON.stringify({ events: [answer("te-re")] }).replace("te-re", `te${NUL}re`);
    await expectRefused(await post(cookie, body));
  });

  it("stores an answer of the six characters backslash, u, 0, 0, 0, 0", async () => {
    const typed = String.raw`\u0000`;
    const res = await post(cookie, { events: [answer(typed)] });
    expect(res.status).toBe(200);
    const [row] = await db.select().from(event);
    expect(row?.data).toMatchObject({ answer: typed });
  });
});

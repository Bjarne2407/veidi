import { describe, expect, it } from "vitest";

import { readJsonBody, readJsonBodyOfAnyType, readTextBody } from "./read-json-body";

const encoder = new TextEncoder();

// A body that arrives in the given chunks and counts how many were asked for.
function chunked(chunks: Uint8Array[], headers: Record<string, string> = {}) {
  const state = { pulled: 0, isCancelled: false };
  const body = new ReadableStream<Uint8Array>(
    {
      pull(controller) {
        const chunk = chunks[state.pulled];
        if (chunk === undefined) {
          controller.close();
          return;
        }
        state.pulled += 1;
        controller.enqueue(chunk);
      },
      cancel() {
        state.isCancelled = true;
      },
    },
    // No read-ahead, so `pulled` is what the reader asked for.
    { highWaterMark: 0 },
  );
  const init = { method: "POST", headers, body, duplex: "half" };
  return { req: new Request("http://localhost:3000/api/x", init), state };
}

function request(body: string | undefined, headers: Record<string, string> = {}) {
  return new Request("http://localhost:3000/api/x", {
    method: "POST",
    headers,
    body: body ?? null,
  });
}

async function expectBadRequest(result: unknown) {
  expect(result).toBeInstanceOf(Response);
  if (!(result instanceof Response)) return;
  expect(result.status).toBe(400);
  expect(await result.json()).toEqual({ error: "bad_request" });
}

describe("readTextBody", () => {
  it("returns a body of exactly the cap and refuses one byte more", async () => {
    expect(await readTextBody(request("a".repeat(10)), 10)).toBe("a".repeat(10));
    expect(await readTextBody(request("a".repeat(11)), 10)).toBeUndefined();
  });

  it("counts bytes, not characters", async () => {
    expect(await readTextBody(request("õõõõõ"), 10)).toBe("õõõõõ");
    expect(await readTextBody(request("õõõõõa"), 10)).toBeUndefined();
  });

  it("returns an empty string when there is no body", async () => {
    expect(await readTextBody(request(undefined), 10)).toBe("");
  });

  it("refuses a Content-Length over the cap without reading the body", async () => {
    const { req, state } = chunked([encoder.encode("ab")], { "content-length": "11" });
    expect(await readTextBody(req, 10)).toBeUndefined();
    expect(state.pulled).toBe(0);
    expect(req.bodyUsed).toBe(false);
  });

  it.each([
    ["missing", {}],
    ["too small", { "content-length": "4" }],
    ["not a number", { "content-length": "many" }],
  ])("stops reading at the cap when Content-Length is %s", async (_name, headers) => {
    const chunks = Array.from({ length: 100 }, () => encoder.encode("abcd"));
    const { req, state } = chunked(chunks, headers);
    expect(await readTextBody(req, 10)).toBeUndefined();
    // 4 + 4 + 4 bytes pass the cap of 10; the other 97 chunks are never asked for.
    expect(state.pulled).toBe(3);
    expect(state.isCancelled).toBe(true);
  });

  it("puts a character back together that is split across two chunks", async () => {
    const bytes = encoder.encode("jõgi 語");
    const { req } = chunked([bytes.slice(0, 2), bytes.slice(2, 8), bytes.slice(8)]);
    expect(await readTextBody(req, 100)).toBe("jõgi 語");
  });
});

describe("readJsonBody", () => {
  const json = { "content-type": "application/json" };

  it("parses a JSON body, with or without a charset parameter", async () => {
    expect(await readJsonBody(request('{"a":1}', json), 100)).toEqual({ a: 1 });
    const withCharset = { "content-type": "Application/JSON; charset=utf-8" };
    expect(await readJsonBody(request('{"a":1}', withCharset), 100)).toEqual({ a: 1 });
  });

  it.each([
    ["text/plain", { "content-type": "text/plain" }],
    ["a form", { "content-type": "application/x-www-form-urlencoded" }],
    ["no content type", {}],
  ])("answers 400 for %s without reading the body", async (_name, headers) => {
    const { req, state } = chunked([encoder.encode('{"a":1}')], headers);
    await expectBadRequest(await readJsonBody(req, 100));
    expect(state.pulled).toBe(0);
  });

  it("answers 400 for a body over the cap, bad JSON and an empty body", async () => {
    await expectBadRequest(await readJsonBody(request('{"a":1}'.padEnd(101, " "), json), 100));
    await expectBadRequest(await readJsonBody(request("{nope", json), 100));
    await expectBadRequest(await readJsonBody(request(undefined, json), 100));
  });
});

describe("a NUL character, which Postgres refuses in text and jsonb", () => {
  const json = { "content-type": "application/json" };
  const read = (body: string) => readJsonBody(request(body, json), 10_000);

  it.each([
    ["a string", '"a\\u0000b"'],
    ["a nested string", '{"a":[1,{"b":"\\u0000"}]}'],
    ["a key", '{"a\\u0000":1}'],
    ["a raw byte in a string", '{"a":"b\u0000c"}'],
  ])("in %s is a 400", async (_name, body) => {
    await expectBadRequest(await read(body));
  });

  it("is not confused with a backslash followed by u0000", async () => {
    expect(await read(String.raw`{"a":"\\u0000"}`)).toEqual({ a: String.raw`\u0000` });
  });

  it("answers 400, not a stack overflow, for JSON nested 100,000 deep", async () => {
    const deep = "[".repeat(100_000) + "]".repeat(100_000);
    await expectBadRequest(await readJsonBody(request(deep, json), 1_000_000));
  });
});

describe("readJsonBodyOfAnyType", () => {
  it("parses JSON sent as text/plain and still caps its size", async () => {
    const plain = { "content-type": "text/plain" };
    expect(await readJsonBodyOfAnyType(request('{"a":1}', plain), 100)).toEqual({ a: 1 });
    await expectBadRequest(
      await readJsonBodyOfAnyType(request('{"a":1}'.padEnd(101, " "), plain), 100),
    );
  });
});

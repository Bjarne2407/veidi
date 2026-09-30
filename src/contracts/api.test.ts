import { v7 as uuidv7 } from "uuid";
import { describe, expect, it } from "vitest";
import type { z } from "zod";

import {
  deleteAccountResponseSchema,
  errorResponseSchema,
  exportResponseSchema,
  getEventsResponseSchema,
  inviteSchema,
  MAX_EVENTS_PER_BATCH,
  patchReportRequestSchema,
  patchReportResponseSchema,
  patchUserRequestSchema,
  patchUserResponseSchema,
  postEventsRequestSchema,
  postEventsResponseSchema,
  postInviteRequestSchema,
  postReportRequestSchema,
  postReportResponseSchema,
  putAccessRequestSchema,
  settingsSchema,
} from "@/contracts/api";
import type { ProgressEvent } from "@/contracts/events";

const event: ProgressEvent = {
  id: uuidv7(),
  at: 1_790_000_000_000,
  offsetMin: 180,
  kind: "lesson",
  ref: "u01-1",
  data: {},
};
const iso = "2026-09-30T08:15:00.000Z";

const samples: [string, z.ZodType, unknown][] = [
  ["error", errorResponseSchema, { error: "rate_limited" }],
  ["POST /api/events request", postEventsRequestSchema, { events: [event] }],
  ["POST /api/events response", postEventsResponseSchema, { inserted: 1 }],
  ["GET /api/events response", getEventsResponseSchema, { events: [event] }],
  ["settings, timed", settingsSchema, { minutes: 10, retention: 0.9 }],
  ["settings, open session", settingsSchema, { minutes: null, retention: 0.9 }],
  [
    "POST /api/reports request",
    postReportRequestSchema,
    {
      itemId: "u01-2-03",
      category: "estonian",
      note: "Sounds unnatural.",
      context: {
        itemId: "u01-2-03",
        mode: "produce",
        answer: "Mida see on",
        path: "/session",
        appVersion: "3a09fd4",
      },
    },
  ],
  [
    "POST /api/reports request, footer feedback",
    postReportRequestSchema,
    { itemId: null, category: "bug", note: "", context: { path: "/", appVersion: "3a09fd4" } },
  ],
  ["POST /api/reports response", postReportResponseSchema, { id: uuidv7() }],
  [
    "GET /api/export response",
    exportResponseSchema,
    {
      exportedAt: iso,
      user: { id: "usr_1", email: "learner@example.com", isGuest: false, createdAt: iso },
      invite: { code: "k3x9", label: "Erasmus group" },
      settings: { minutes: 5, retention: 0.9 },
      events: [event],
      reports: [
        {
          id: uuidv7(),
          itemId: "u01-2-03",
          category: "estonian",
          note: "Sounds unnatural.",
          context: { itemId: "u01-2-03", path: "/session", appVersion: "3a09fd4" },
          createdAt: iso,
          resolvedAt: null,
        },
        {
          id: uuidv7(),
          itemId: null,
          category: "bug",
          note: "",
          context: { path: "/", appVersion: "3a09fd4" },
          createdAt: iso,
          resolvedAt: iso,
        },
      ],
      sessions: [{ createdAt: iso, lastUsedAt: iso, expiresAt: iso }],
    },
  ],
  [
    "GET /api/export response, guest with nothing extra",
    exportResponseSchema,
    {
      exportedAt: iso,
      user: { id: "usr_2", email: null, isGuest: true, createdAt: iso },
      invite: null,
      settings: null,
      events: [],
      reports: [],
      sessions: [],
    },
  ],
  ["DELETE /api/account response", deleteAccountResponseSchema, { isDeleted: true }],
  ["PUT /api/admin/access request", putAccessRequestSchema, { signupMode: "public" }],
  [
    "POST /api/admin/invites request",
    postInviteRequestSchema,
    { label: "Erasmus group", maxUses: 1 },
  ],
  [
    "invite",
    inviteSchema,
    { code: "k3x9", label: "Erasmus group", maxUses: 1, uses: 0, revokedAt: null, createdAt: iso },
  ],
  ["PATCH /api/admin/reports request", patchReportRequestSchema, { isResolved: true }],
  [
    "PATCH /api/admin/reports response",
    patchReportResponseSchema,
    { id: uuidv7(), resolvedAt: iso },
  ],
  ["PATCH /api/admin/users request", patchUserRequestSchema, { isBanned: true, reason: "spam" }],
  ["PATCH /api/admin/users response", patchUserResponseSchema, { id: "usr_1", isBanned: true }],
];

describe("api schemas", () => {
  it.each(samples)("round-trips %s through JSON", (_name, schema, body) => {
    expect(schema.parse(JSON.parse(JSON.stringify(body)))).toEqual(body);
  });

  it("rejects an empty event batch", () => {
    expect(() => postEventsRequestSchema.parse({ events: [] })).toThrow();
  });

  it(`rejects a batch over ${MAX_EVENTS_PER_BATCH} events`, () => {
    const events = Array.from({ length: MAX_EVENTS_PER_BATCH + 1 }, () => ({
      ...event,
      id: uuidv7(),
    }));
    expect(() => postEventsRequestSchema.parse({ events })).toThrow();
  });

  it("rejects session lengths other than 5, 10, 15 or open", () => {
    expect(() => settingsSchema.parse({ minutes: 20, retention: 0.9 })).toThrow();
  });

  it("rejects a report category outside the five", () => {
    const body = {
      itemId: null,
      category: "spam",
      note: "",
      context: { path: "/", appVersion: "x" },
    };
    expect(() => postReportRequestSchema.parse(body)).toThrow();
  });

  it.each([
    ["token", "tok_secret"],
    ["ipAddress", "203.0.113.7"],
    ["userAgent", "Mozilla/5.0"],
  ])("rejects an exported session carrying %s", (key, value) => {
    const body = {
      exportedAt: iso,
      user: { id: "usr_1", email: null, isGuest: true, createdAt: iso },
      invite: null,
      settings: null,
      events: [],
      reports: [],
      sessions: [{ createdAt: iso, lastUsedAt: iso, expiresAt: iso, [key]: value }],
    };
    expect(() => exportResponseSchema.parse(body)).toThrow();
  });

  it("defaults a new invite to one use", () => {
    expect(postInviteRequestSchema.parse({ label: "Kadri" })).toEqual({
      label: "Kadri",
      maxUses: 1,
    });
  });
});

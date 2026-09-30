// Request and response bodies for every route under src/app/api.
// Timestamps are ISO strings, except event `at` (ms). Frozen after plan 00.
import { z } from "zod";

import { itemIdSchema } from "@/contracts/content";
import { answerModeSchema, eventSchema } from "@/contracts/events";

// ---------- errors (docs/standards.md D7: { error: code }) ----------

export const errorCodeSchema = z.enum([
  "bad_request",
  "unauthorized",
  "forbidden",
  "not_found",
  "conflict",
  "rate_limited",
  "internal",
]);
export type ErrorCode = z.infer<typeof errorCodeSchema>;

export const errorResponseSchema = z.strictObject({ error: errorCodeSchema });
export type ErrorResponse = z.infer<typeof errorResponseSchema>;

const isoSchema = z.iso.datetime();

// ---------- /api/events ----------

export const MAX_EVENTS_PER_BATCH = 200;

// POST, also as a text/plain keepalive flush with the same JSON.
export const postEventsRequestSchema = z.strictObject({
  events: z.array(eventSchema).min(1).max(MAX_EVENTS_PER_BATCH),
});
export type PostEventsRequest = z.infer<typeof postEventsRequestSchema>;

// Already stored ids are skipped, so inserted can be less than sent.
export const postEventsResponseSchema = z.strictObject({ inserted: z.int().nonnegative() });
export type PostEventsResponse = z.infer<typeof postEventsResponseSchema>;

// GET: the user's whole log, ordered by (at, id).
export const getEventsResponseSchema = z.strictObject({ events: z.array(eventSchema) });
export type GetEventsResponse = z.infer<typeof getEventsResponseSchema>;

// ---------- /api/settings ----------

export const SESSION_MINUTES = [5, 10, 15] as const;
export const DEFAULT_SESSION_MINUTES = 10;
export const DEFAULT_RETENTION = 0.9;

// GET response and PUT request. minutes null = open session.
export const settingsSchema = z.strictObject({
  minutes: z.literal(SESSION_MINUTES).nullable(),
  retention: z.number().min(0.7).max(0.97),
});
export type Settings = z.infer<typeof settingsSchema>;

// ---------- /api/reports ----------

export const reportCategorySchema = z.enum(["estonian", "translation", "audio", "bug", "other"]);
export type ReportCategory = z.infer<typeof reportCategorySchema>;

export const MAX_REPORT_NOTE_LENGTH = 1000;

// Filled in automatically by the client (plan 12).
export const reportContextSchema = z.strictObject({
  itemId: itemIdSchema.optional(),
  mode: answerModeSchema.optional(),
  answer: z.string().max(500).optional(),
  path: z.string().max(500),
  appVersion: z.string().max(64),
});
export type ReportContext = z.infer<typeof reportContextSchema>;

export const postReportRequestSchema = z.strictObject({
  itemId: itemIdSchema.nullable(),
  category: reportCategorySchema,
  note: z.string().max(MAX_REPORT_NOTE_LENGTH),
  context: reportContextSchema,
});
export type PostReportRequest = z.infer<typeof postReportRequestSchema>;

export const postReportResponseSchema = z.strictObject({ id: z.uuid() });
export type PostReportResponse = z.infer<typeof postReportResponseSchema>;

// ---------- /api/export (GET, a JSON download) ----------

export const exportResponseSchema = z.strictObject({
  exportedAt: isoSchema,
  user: z.strictObject({
    id: z.string(),
    email: z.email().nullable(),
    isGuest: z.boolean(),
    createdAt: isoSchema,
  }),
  // The invite link the account came through, if any (L11).
  invite: z.strictObject({ code: z.string().min(1), label: z.string().min(1).max(100) }).nullable(),
  settings: settingsSchema.nullable(),
  events: z.array(eventSchema),
  reports: z.array(
    z.strictObject({
      id: z.uuid(),
      itemId: itemIdSchema.nullable(),
      category: reportCategorySchema,
      note: z.string().max(MAX_REPORT_NOTE_LENGTH),
      context: reportContextSchema,
      createdAt: isoSchema,
      resolvedAt: isoSchema.nullable(),
    }),
  ),
  // Never the token, IP or user agent (L8, L11); strict so they cannot slip in.
  sessions: z.array(
    z.strictObject({ createdAt: isoSchema, lastUsedAt: isoSchema, expiresAt: isoSchema }),
  ),
});
export type ExportResponse = z.infer<typeof exportResponseSchema>;

// ---------- /api/account (DELETE, immediate) ----------

export const deleteAccountResponseSchema = z.strictObject({ isDeleted: z.literal(true) });
export type DeleteAccountResponse = z.infer<typeof deleteAccountResponseSchema>;

// ---------- /api/admin/* (role admin; reads happen in server components) ----------

export const signupModeSchema = z.enum(["invite", "public"]);
export type SignupMode = z.infer<typeof signupModeSchema>;

// PUT /api/admin/access
export const putAccessRequestSchema = z.strictObject({ signupMode: signupModeSchema });
export type PutAccessRequest = z.infer<typeof putAccessRequestSchema>;
export const putAccessResponseSchema = z.strictObject({ signupMode: signupModeSchema });

export const inviteSchema = z.strictObject({
  code: z.string().min(1),
  label: z.string().min(1).max(100),
  maxUses: z.int().positive(),
  uses: z.int().nonnegative(),
  revokedAt: isoSchema.nullable(),
  createdAt: isoSchema,
});
export type Invite = z.infer<typeof inviteSchema>;

// POST /api/admin/invites → Invite
export const postInviteRequestSchema = z.strictObject({
  label: z.string().min(1).max(100),
  maxUses: z.int().positive().max(1000).default(1),
});
export type PostInviteRequest = z.input<typeof postInviteRequestSchema>;

// DELETE /api/admin/invites/[code] revokes → Invite

// PATCH /api/admin/reports/[id]
export const patchReportRequestSchema = z.strictObject({ isResolved: z.boolean() });
export type PatchReportRequest = z.infer<typeof patchReportRequestSchema>;
export const patchReportResponseSchema = z.strictObject({
  id: z.uuid(),
  resolvedAt: isoSchema.nullable(),
});
export type PatchReportResponse = z.infer<typeof patchReportResponseSchema>;

// PATCH /api/admin/users/[id] bans or unbans
export const patchUserRequestSchema = z.strictObject({
  isBanned: z.boolean(),
  reason: z.string().max(500).optional(),
});
export type PatchUserRequest = z.infer<typeof patchUserRequestSchema>;
export const patchUserResponseSchema = z.strictObject({ id: z.string(), isBanned: z.boolean() });
export type PatchUserResponse = z.infer<typeof patchUserResponseSchema>;

// DELETE /api/admin/users/[id] → same body as DELETE /api/account

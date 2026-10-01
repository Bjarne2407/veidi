import { z } from "zod";

// A user id or an invite code from an admin route's path. Better Auth's ids are
// 32 characters, an invite code is 22 (access.ts); 64 leaves room for an id set
// by hand. Postgres refuses U+0000 in a text parameter, so that would be a 500.
export const pathKeySchema = z
  .string()
  .min(1)
  .max(64)
  .refine((value) => !value.includes("\u0000"));

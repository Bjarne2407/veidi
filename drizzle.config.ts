import { existsSync } from "node:fs";

import { defineConfig } from "drizzle-kit";

// drizzle-kit runs outside Next, so load the worktree's .env.local itself.
if (existsSync(".env.local")) process.loadEnvFile(".env.local");

const url = process.env.DATABASE_URL;
if (!url) throw new Error("DATABASE_URL is not set (see .env.example)");

export default defineConfig({
  dialect: "postgresql",
  schema: "./src/server/db/schema.ts",
  // DRIZZLE_OUT lets the drift check generate into a scratch copy.
  out: process.env.DRIZZLE_OUT ?? "./drizzle",
  dbCredentials: { url },
  strict: true,
  verbose: true,
});

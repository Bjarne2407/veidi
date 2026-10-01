// Server environment, validated once at startup. The only place that reads
// process.env (lint rule); client values live in src/client/env.ts.
// Imported by next.config.ts, so `next build` and `next dev` fail early with
// a readable list of what is missing.
import { z } from "zod";

const optionalString = z.string().trim().min(1).optional();

const postgresUrl = z.url({ protocol: /^postgres(ql)?$/ });

// Production reaches the database through the Hyperdrive binding, so the
// deployed Worker needs no connection string; local and tests still do.
const buildSchema = (databaseUrl: z.ZodType<string | undefined>) =>
  z
    .object({
      // local: next dev, tests, CI builds. production: the deployed Worker.
      DEPLOY_ENV: z.enum(["local", "production"]).default("local"),
      DATABASE_URL: databaseUrl,
      BETTER_AUTH_SECRET: z.string().min(32, "at least 32 characters (openssl rand -base64 32)"),
      BETTER_AUTH_URL: z.url().optional(),
      // Without it, mail is logged to the console instead of sent (plan 03).
      BREVO_API_KEY: optionalString,
      MAIL_FROM: z.string().trim().min(1).default("Veidi <hello@veidi.app>"),
      // Where reports go (plan 12).
      OPERATOR_EMAIL: z.email().optional(),
      // Better Auth admin plugin (plan 03), comma separated.
      ADMIN_USER_IDS: z
        .string()
        .default("")
        .transform((ids) =>
          ids
            .split(",")
            .map((id) => id.trim())
            .filter(Boolean),
        ),
      // Impressum (plan 15, docs/legal.md).
      OPERATOR_NAME: optionalString,
      OPERATOR_ADDRESS: optionalString,
      CONTACT_EMAIL: z.email().optional(),
    })
    .superRefine((env, ctx) => {
      if (env.DEPLOY_ENV !== "production") return;
      const required = [
        "BETTER_AUTH_URL",
        "BREVO_API_KEY",
        "OPERATOR_EMAIL",
        "OPERATOR_NAME",
        "OPERATOR_ADDRESS",
        "CONTACT_EMAIL",
      ] as const;
      for (const key of required) {
        if (env[key] === undefined)
          ctx.addIssue({ code: "custom", path: [key], message: "required in production" });
      }
      if (env.ADMIN_USER_IDS.length === 0) {
        ctx.addIssue({
          code: "custom",
          path: ["ADMIN_USER_IDS"],
          message: "required in production",
        });
      }
    });

export type ServerEnv = z.infer<ReturnType<typeof buildSchema>>;

export function parseEnv(source: Record<string, string | undefined>): ServerEnv {
  // KEY= in an env file means unset, not "".
  const present = Object.fromEntries(Object.entries(source).filter(([, value]) => value !== ""));
  const databaseUrl = present.DEPLOY_ENV === "production" ? postgresUrl.optional() : postgresUrl;
  const result = buildSchema(databaseUrl).safeParse(present, {
    error: (issue) => (issue.input === undefined ? "missing" : undefined),
  });
  if (result.success) return result.data;
  const lines = result.error.issues.map(
    (issue) => `  ${issue.path.join(".") || "(env)"}: ${issue.message}`,
  );
  throw new Error(`Invalid environment variables:\n${lines.join("\n")}\nSee .env.example.`);
}

export const env = parseEnv(process.env);

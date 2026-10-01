import { describe, expect, it } from "vitest";

import { parseEnv } from "@/server/env";

const minimal = {
  DATABASE_URL: "postgres://veidi:veidi@localhost:54329/veidi",
  BETTER_AUTH_SECRET: "x".repeat(32),
};

const production = {
  ...minimal,
  DEPLOY_ENV: "production",
  BETTER_AUTH_URL: "https://veidi.app",
  BREVO_API_KEY: "xkeysib-test",
  OPERATOR_EMAIL: "ops@example.com",
  ADMIN_USER_IDS: "usr_1, usr_2",
  OPERATOR_NAME: "Test Operator",
  OPERATOR_ADDRESS: "Street 1, 12345 City",
  CONTACT_EMAIL: "hello@example.com",
};

describe("parseEnv", () => {
  it("runs locally with only the database url and auth secret", () => {
    const env = parseEnv(minimal);
    expect(env.DEPLOY_ENV).toBe("local");
    expect(env.BREVO_API_KEY).toBeUndefined();
    expect(env.ADMIN_USER_IDS).toEqual([]);
  });

  it("defaults MAIL_FROM to the hello@ sender when unset", () => {
    expect(parseEnv(minimal).MAIL_FROM).toBe("Veidi <hello@veidi.app>");
  });

  it("treats empty values from a copied .env.example as unset", () => {
    expect(() =>
      parseEnv({ ...minimal, BETTER_AUTH_URL: "", OPERATOR_EMAIL: "", BREVO_API_KEY: "" }),
    ).not.toThrow();
  });

  it("names every missing required key in one readable message", () => {
    expect(() => parseEnv({})).toThrow(
      /DATABASE_URL[\s\S]*BETTER_AUTH_SECRET[\s\S]*See \.env\.example/,
    );
  });

  it("rejects a short auth secret with the fix in the message", () => {
    expect(() => parseEnv({ ...minimal, BETTER_AUTH_SECRET: "short" })).toThrow(/openssl rand/);
  });

  it("rejects a database url that is not postgres", () => {
    expect(() => parseEnv({ ...minimal, DATABASE_URL: "mysql://localhost/veidi" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it("requires mail, operator, admin and impressum values in production", () => {
    expect(() => parseEnv({ ...minimal, DEPLOY_ENV: "production" })).toThrow(
      /BETTER_AUTH_URL[\s\S]*BREVO_API_KEY[\s\S]*OPERATOR_EMAIL[\s\S]*CONTACT_EMAIL[\s\S]*ADMIN_USER_IDS/,
    );
  });

  it("accepts a complete production env and splits admin ids", () => {
    expect(parseEnv(production).ADMIN_USER_IDS).toEqual(["usr_1", "usr_2"]);
  });

  it("accepts production without a database url", () => {
    const { DATABASE_URL: _unused, ...withoutDb } = production;
    expect(parseEnv(withoutDb).DATABASE_URL).toBeUndefined();
  });

  it("rejects a database url that is not postgres in production", () => {
    expect(() => parseEnv({ ...production, DATABASE_URL: "mysql://localhost/veidi" })).toThrow(
      /DATABASE_URL/,
    );
  });

  it.each([
    ["local", { DEPLOY_ENV: "local" }],
    ["unset", {}],
    ["empty", { DEPLOY_ENV: "" }],
    ["unknown", { DEPLOY_ENV: "staging" }],
  ])("still requires a database url when DEPLOY_ENV is %s", (_name, extra) => {
    expect(() => parseEnv({ BETTER_AUTH_SECRET: "x".repeat(32), ...extra })).toThrow(
      /DATABASE_URL: missing/,
    );
  });
});

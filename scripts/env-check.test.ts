import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const script = path.join(root, "scripts", "env-check.sh");

let dir = "";

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "env-check-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const check = (content?: string) => {
  const file = path.join(dir, "env");
  if (content !== undefined) writeFileSync(file, content);
  const result = spawnSync("bash", [script, file], {
    cwd: dir,
    encoding: "utf8",
    env: { NODE_ENV: "test", PATH: "/usr/bin:/bin" },
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
};

describe("env-check.sh", () => {
  it("names what is set and never prints a value", () => {
    const r = check(
      "DATABASE_URL=postgres://value-one\nBETTER_AUTH_SECRET=value-two\nBREVO_API_KEY=value-three\n",
    );
    expect(r.code).toBe(0);
    expect(r.out).toContain("set      DATABASE_URL (required)");
    expect(r.out).toContain("set      BETTER_AUTH_SECRET (required)");
    expect(r.out).toContain("set      BREVO_API_KEY\n");
    expect(r.out).toContain("not set  OPERATOR_EMAIL\n");
    expect(r.out + r.err).not.toContain("value-");
  });

  it("counts an empty value as not set and exits 1 for a required one", () => {
    const r = check("DATABASE_URL=postgres://value-one\nBETTER_AUTH_SECRET=\n");
    expect(r.code).toBe(1);
    expect(r.out).toContain("not set  BETTER_AUTH_SECRET (required)");
    expect(r.out + r.err).not.toContain("value-");
  });

  it("exits 1 and points to dev-db.sh when the file is missing", () => {
    const r = check();
    expect(r.code).toBe(1);
    expect(r.err).toContain("run bash scripts/dev-db.sh");
  });
});

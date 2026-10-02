import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const script = path.join(root, "scripts", "change-class.sh");

let dir = "";

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "change-class-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

// Paths go in one per line; `raw` replaces that when the exact bytes matter.
const classify = (paths: string[], raw?: string) => {
  const result = spawnSync("bash", [script], {
    cwd: dir,
    encoding: "utf8",
    input: raw ?? paths.map((p) => `${p}\n`).join(""),
    env: { NODE_ENV: "test", PATH: "/usr/bin:/bin" },
  });
  return { code: result.status, out: result.stdout, err: result.stderr };
};

const expectClass = (paths: string[], expected: string, raw?: string) => {
  const r = classify(paths, raw);
  expect(r.code).toBe(0);
  expect(r.out).toBe(`${expected}\n`);
  expect(r.err).toBe("");
};

describe("change-class.sh", () => {
  it("calls a plan file docs", () => {
    expectClass(["docs/plans/x.md"], "docs");
  });

  it("calls a path under docs/ docs whatever its extension", () => {
    expectClass(["docs/design/mockups/round-5.html"], "docs");
  });

  it("calls markdown files outside docs/ docs", () => {
    expectClass(["CLAUDE.md"], "docs");
    expectClass([".claude/skills/x/SKILL.md"], "docs");
    expectClass(["content/validation.md"], "docs");
  });

  it("calls content, audio and generated files content, docs among them allowed", () => {
    expectClass(
      ["content/unit-01.json", "public/audio/a.mp3", "src/generated/content.ts", "docs/a.html"],
      "content",
    );
  });

  it("calls one code path among docs paths full", () => {
    expectClass(["docs/a.md", "src/domain/srs.ts", "docs/b.md"], "full");
  });

  it("matches prefix and suffix as written, not as substrings", () => {
    expectClass(["docs.ts"], "full");
    expectClass(["mydocs/a.txt"], "full");
    expectClass(["content.json"], "full");
  });

  it("calls empty input full", () => {
    expectClass([], "full", "");
  });

  it("calls input of only blank lines full", () => {
    expectClass([], "full", "\n\n");
  });

  it("skips a blank line between paths", () => {
    expectClass([], "docs", "docs/a.md\n\ndocs/b.md\n");
  });

  it("counts a last line without a trailing newline", () => {
    expectClass([], "full", "docs/a.md\nsrc/a.ts");
    expectClass([], "docs", "docs/a.md");
  });

  it("treats a line as one path even when it has a space", () => {
    expectClass(["src/a b.md"], "docs");
  });

  it("handles non-ASCII paths", () => {
    expectClass(["public/audio/õun.mp3"], "content");
  });
});

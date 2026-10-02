import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { ownedPatterns } from "../.claude/hooks/lib.mjs";

let dir = "";

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "owned-patterns-"));
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

// Writes a whole small plan: the Owns lines, then any further sections, then Steps.
const owned = (lines: string[], rest: string[] = []) => {
  const file = path.join(dir, "plan.md");
  const text = ["# Plan 99", "", "## Owns", ...lines, "", ...rest, "## Steps", "", "1. Do it.", ""];
  writeFileSync(file, text.join("\n"));
  return ownedPatterns(file);
};

describe("ownedPatterns", () => {
  it("returns every owned path and nothing from a separate Off limits heading", () => {
    const result = owned(
      [
        "- `src/domain/srs.ts` (the interval only) and `scripts/x/`.",
        "- `e2e/**/*.test.ts`, run with `pnpm`.",
      ],
      ["## Off limits", "", "- `package.json`", "- `src/contracts/**`", ""],
    );
    expect(result).toEqual(["src/domain/srs.ts", "scripts/x/**", "e2e/**/*.test.ts"]);
  });

  it("drops an Off limits bullet with its continuation lines and keeps the next bullet", () => {
    const result = owned([
      "- `docs/audits/a.md`",
      "- Off limits: `src/contracts/**`, `package.json`, the lockfile,",
      "  `wrangler.jsonc` and anything else outside",
      "  this list, which goes to `/escalate`.",
      "- `e2e/b.test.ts`",
    ]);
    expect(result).toEqual(["docs/audits/a.md", "e2e/b.test.ts"]);
  });

  it("drops the comma form with its sub-list and keeps a bullet that mentions off limits later in its text", () => {
    const result = owned([
      "- `src/server/env.ts`",
      "- Off limits, findings there become notes:",
      "  - `src/app/privacy/**`",
      "  - `docker-compose.yml`",
      "- Any file an open plan owns is off limits too, see `docs/plans/status.md`.",
    ]);
    expect(result).toEqual(["src/server/env.ts", "docs/plans/status.md"]);
  });

  it("keeps a path that an owned bullet names even when the Off limits bullet names it too", () => {
    const result = owned([
      "- `package.json`: two script lines.",
      "- Off limits: `package.json` apart from those lines, `scripts/dev-db.sh`.",
    ]);
    expect(result).toEqual(["package.json"]);
  });

  it("drops an Off limits paragraph and keeps the paragraph after it", () => {
    const result = owned([
      "- `src/client/sync.ts`",
      "",
      "Off limits: `src/client/queue.ts` and",
      "`src/app/settings/**`.",
      "",
      "While this plan is open, plan 28 leaves `src/server/db/client.ts` alone.",
    ]);
    expect(result).toEqual(["src/client/sync.ts", "src/server/db/client.ts"]);
  });

  it("adds the test siblings when the section says their tests", () => {
    const result = owned(["- `src/domain/srs.ts`, `src/domain/x/` and their tests."]);
    expect(result).toEqual([
      "src/domain/srs.ts",
      "src/domain/srs.test.ts",
      "src/domain/srs.int.test.ts",
      "src/domain/x/**",
    ]);
  });

  it("adds no test siblings when only an Off limits bullet says their tests", () => {
    const result = owned([
      "- `src/domain/srs.ts`.",
      "- Off limits: `src/domain/planner.ts` and their tests.",
    ]);
    expect(result).toEqual(["src/domain/srs.ts"]);
  });

  it("returns nothing for a file that does not exist", () => {
    expect(ownedPatterns(path.join(dir, "missing.md"))).toEqual([]);
  });

  it("keeps an indented sub-bullet that starts with Off limits", () => {
    const result = owned([
      "- `src/a.ts`, with one part left alone:",
      "  - Off limits: `src/b.ts`",
      "",
      "  - Off limits: `src/c.ts`",
    ]);
    expect(result).toEqual(["src/a.ts", "src/b.ts", "src/c.ts"]);
  });

  it("drops Off limits in any letter case, as a bullet and as a paragraph", () => {
    const result = owned([
      "- `src/a.ts`",
      "- OFF LIMITS: `src/b.ts`",
      "",
      "off limits: `src/c.ts`",
    ]);
    expect(result).toEqual(["src/a.ts"]);
  });

  it("drops only when a colon, a comma or the line end follows the words", () => {
    const result = owned([
      "- Off limitsless `src/b.ts`.",
      "- Off limits except `src/d.ts`, which this plan owns.",
      "- Off limits",
      "  - `src/c.ts`",
    ]);
    expect(result).toEqual(["src/b.ts", "src/d.ts"]);
  });

  it("drops an Off limits paragraph right under the heading", () => {
    const result = owned(["Off limits: `src/a.ts`", "", "- `src/b.ts`"]);
    expect(result).toEqual(["src/b.ts"]);
  });

  it("returns nothing for a plan without an Owns section", () => {
    const file = path.join(dir, "plan.md");
    const text = [
      "# Plan 99",
      "",
      "## Read first",
      "",
      "- Off limits (other open plans): `src/a.ts`.",
      "",
      "## Steps",
      "",
      "1. Do it.",
      "",
    ];
    writeFileSync(file, text.join("\n"));
    expect(ownedPatterns(file)).toEqual([]);
  });
});

import { spawnSync } from "node:child_process";
import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const script = path.join(root, "scripts", "dev-down.sh");

const sha = "6643a2ea858b4ef9ea6ea740c74b21b8e05dc4a2";
const main = "/Users/test/Privat/veidi";
const live = "/Users/test/Privat/veidi/.claude/worktrees/19-hosting";
const other = "/Users/test/Privat/veidi/.claude/worktrees/20-other";

// Records as `git worktree list --porcelain` prints them.
const mainRecord = [`worktree ${main}`, `HEAD ${sha}`, "branch refs/heads/main"];
const branchRecord = (p: string) => [`worktree ${p}`, `HEAD ${sha}`, "branch refs/heads/pr/x"];
const detachedRecord = (p: string) => [`worktree ${p}`, `HEAD ${sha}`, "detached"];
const prunableRecord = (p: string) => [
  `worktree ${p}`,
  `HEAD ${sha}`,
  "branch refs/heads/pr/gone",
  "prunable gitdir file points to non-existent location",
];
// Records separated by a blank line, with a trailing newline after the last one.
const porcelain = (...records: string[][]) =>
  records.map((r) => r.join("\n")).join("\n\n") + "\n\n";

const mainOnly = porcelain(mainRecord);
// Ends without a trailing newline and has a detached entry.
const refusing = [mainRecord, branchRecord(live), detachedRecord(other)]
  .map((r) => r.join("\n"))
  .join("\n\n");

let dir = "";
let callsFile = "";

beforeEach(() => {
  dir = mkdtempSync(path.join(tmpdir(), "dev-down-"));
  callsFile = path.join(dir, "calls");
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const run = (fixture: string, args: string[] = [], dockerExit = 0) => {
  const stubDir = path.join(dir, "bin");
  const docker = path.join(stubDir, "docker");
  mkdirSync(stubDir, { recursive: true });
  writeFileSync(docker, `#!/bin/sh\necho "$*" >> '${callsFile}'\nexit ${String(dockerExit)}\n`);
  chmodSync(docker, 0o755);
  rmSync(callsFile, { force: true });
  const result = spawnSync("bash", [script, ...args], {
    cwd: root,
    encoding: "utf8",
    env: { NODE_ENV: "test", PATH: `${stubDir}:/usr/bin:/bin`, VEIDI_WORKTREE_PORCELAIN: fixture },
  });
  const calls = existsSync(callsFile)
    ? readFileSync(callsFile, "utf8").split("\n").filter(Boolean)
    : [];
  return { code: result.status, out: `${result.stdout}${result.stderr}`, calls };
};

describe("dev-down.sh", () => {
  it("refuses and lists the worktrees when another worktree exists", () => {
    const r = run(refusing);
    expect(r.code).toBe(1);
    expect(r.out).toContain(live);
    expect(r.out).toContain(other);
    expect(r.out).not.toContain(`${main}\n`);
    expect(r.out).toContain("--force");
    expect(r.calls).toEqual([]);
  });

  it("stops the container once with --force while worktrees exist", () => {
    const r = run(refusing, ["--force"]);
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["compose stop"]);
  });

  it("stops the container when only the main checkout exists", () => {
    const r = run(mainOnly);
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["compose stop"]);
  });

  it("stops with --force when only the main checkout exists", () => {
    const r = run(mainOnly, ["--force"]);
    expect(r.code).toBe(0);
    expect(r.calls).toEqual(["compose stop"]);
  });

  it("ignores prunable worktrees", () => {
    const gone = run(porcelain(mainRecord, prunableRecord(live)));
    expect(gone.code).toBe(0);
    expect(gone.calls).toEqual(["compose stop"]);

    const mixed = run(porcelain(mainRecord, branchRecord(live), prunableRecord(other)));
    expect(mixed.code).toBe(1);
    expect(mixed.out).toContain(live);
    expect(mixed.out).not.toContain(other);
    expect(mixed.calls).toEqual([]);
  });

  it("counts a worktree whose path merely contains the word prunable", () => {
    const r = run(porcelain(mainRecord, branchRecord("/Users/test/prunable-stuff")));
    expect(r.code).toBe(1);
    expect(r.out).toContain("/Users/test/prunable-stuff");
    expect(r.calls).toEqual([]);
  });

  it("dry run touches nothing", () => {
    const refused = run(refusing, ["--dry-run"]);
    expect(refused.code).toBe(1);
    expect(refused.out).toContain(live);
    expect(refused.calls).toEqual([]);

    const would = run(mainOnly, ["--dry-run"]);
    expect(would.code).toBe(0);
    expect(would.out).toContain("would stop");
    expect(would.calls).toEqual([]);

    for (const args of [
      ["--dry-run", "--force"],
      ["--force", "--dry-run"],
    ]) {
      const forced = run(refusing, args);
      expect(forced.code).toBe(0);
      expect(forced.out).toContain("would stop");
      expect(forced.calls).toEqual([]);
    }
  });

  it("fails when docker compose stop fails", () => {
    const r = run(mainOnly, [], 3);
    expect(r.code).not.toBe(0);
    expect(r.code).not.toBeNull();
    expect(r.calls).toEqual(["compose stop"]);
  });

  it("rejects an unknown flag", () => {
    const r = run(mainOnly, ["--dry-rn"]);
    expect(r.code).toBe(2);
    expect(r.out).toContain("--dry-rn");
    expect(r.calls).toEqual([]);
  });

  it("refuses input without a main checkout", () => {
    const r = run("HEAD 6643a2ea858b4ef9ea6ea740c74b21b8e05dc4a2\nbranch refs/heads/main\n");
    expect(r.code).not.toBe(0);
    expect(r.code).not.toBeNull();
    expect(r.calls).toEqual([]);
  });

  it("treats paths as data", () => {
    const marker = path.join(dir, "pwned");
    const spaced = `/Users/test/with space/$(touch ${marker})`;
    const ticked = `/Users/test/\`touch ${marker}\``;
    const fixture = porcelain(mainRecord, branchRecord(spaced), branchRecord(ticked));

    const refused = run(fixture);
    expect(refused.code).toBe(1);
    expect(refused.out).toContain(spaced);
    expect(refused.out).toContain(ticked);
    expect(existsSync(marker)).toBe(false);

    const forced = run(fixture, ["--force"]);
    expect(forced.code).toBe(0);
    expect(forced.calls).toEqual(["compose stop"]);
    expect(existsSync(marker)).toBe(false);
  });
});

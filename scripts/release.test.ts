import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const script = path.join(root, "scripts", "release.sh");
const which = (name: string) =>
  spawnSync("sh", ["-c", `command -v ${name}`], { encoding: "utf8" }).stdout.trim();
const gitBin = which("git");
const jqBin = which("jq");

// gh answers each check-runs call from the next numbered fixture (the last one repeats), records
// every call on one line, and on `workflow run` also records the tags origin has at that moment.
const ghStub = `#!/usr/bin/env bash
echo "gh $*" >> "$CALLS"
case "$1 $2" in
  "api repos/"*check-runs*)
    n=$(( $(cat "$FIX/n" 2>/dev/null || echo 0) + 1 ))
    [ -f "$FIX/$n.json" ] || n=$(cat "$FIX/last")
    echo "$n" > "$FIX/n"
    cat "$FIX/$n.json" ;;
  "workflow run")
    git ls-remote --tags origin > "$FIX/tags-at-dispatch"
    exit "\${GH_RUN_EXIT:-0}" ;;
  *) echo "unexpected gh call: $*" >&2; exit 99 ;;
esac
`;
const curlStub = `#!/usr/bin/env bash
echo "curl $*" >> "$CALLS"
exit 1
`;

interface CheckRun {
  id: number;
  name: string;
  status: string;
  conclusion: string | null;
  started_at: string | null;
}
const checkRun = (r: Partial<CheckRun> & { id: number; name: string }): CheckRun => ({
  status: "completed",
  conclusion: "success",
  started_at: `2026-10-01T10:${String(r.id).padStart(2, "0")}:00Z`,
  ...r,
});
const green = (ci: number, e2e: number) => [
  checkRun({ id: ci, name: "ci" }),
  checkRun({ id: e2e, name: "e2e" }),
];
const pending = (status: "queued" | "in_progress", ci: number, e2e: number) =>
  [
    checkRun({ id: ci, name: "ci", status, conclusion: null }),
    checkRun({ id: e2e, name: "e2e", status, conclusion: null }),
  ].map((r) => (status === "queued" ? { ...r, started_at: null } : r));

let dir = "";
let clone = "";
let origin = "";
let fix = "";
let calls = "";
let commits: string[] = [];

const git = (cwd: string, ...args: string[]) => {
  const r = spawnSync(
    "git",
    ["-c", "commit.gpgsign=false", "-c", "user.name=t", "-c", "user.email=t@t", ...args],
    {
      cwd,
      encoding: "utf8",
      env: {
        NODE_ENV: "test",
        PATH: `${path.dirname(gitBin)}:/usr/bin:/bin`,
        GIT_CONFIG_GLOBAL: "/dev/null",
      },
    },
  );
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};

beforeEach(() => {
  dir = realpathSync(mkdtempSync(path.join(tmpdir(), "release-")));
  origin = path.join(dir, "origin.git");
  clone = path.join(dir, "clone");
  fix = path.join(dir, "fix");
  calls = path.join(dir, "calls");
  mkdirSync(fix);
  git(dir, "init", "-q", "--bare", "-b", "main", origin);
  git(dir, "init", "-q", "-b", "main", clone);
  git(clone, "remote", "add", "origin", origin);
  for (const f of ["a", "b", "c"]) {
    writeFileSync(path.join(clone, f), f);
    git(clone, "add", "-A");
    git(clone, "commit", "-q", "-m", f);
  }
  commits = git(clone, "rev-list", "--reverse", "HEAD").split("\n");
  git(clone, "push", "-q", "origin", "main", `${commits[0]}:refs/heads/production`);
  mkdirSync(path.join(dir, "bin"));
  symlinkSync(gitBin, path.join(dir, "bin", "git"));
  symlinkSync(jqBin, path.join(dir, "bin", "jq"));
  writeFileSync(path.join(dir, "bin", "gh"), ghStub, { mode: 0o755 });
  writeFileSync(path.join(dir, "bin", "curl"), curlStub, { mode: 0o755 });
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const answers = (...list: CheckRun[][]) => {
  list.forEach((a, i) => {
    writeFileSync(path.join(fix, `${i + 1}.json`), JSON.stringify(a));
  });
  writeFileSync(path.join(fix, "last"), String(list.length));
};
const release = (env: Record<string, string> = {}, commit?: string, flags = ["--yes"]) => {
  const r = spawnSync("bash", [script, ...flags, ...(commit ? [commit] : [])], {
    cwd: clone,
    encoding: "utf8",
    env: {
      NODE_ENV: "test",
      PATH: [path.join(dir, "bin"), "/usr/bin", "/bin"].join(":"),
      GIT_CONFIG_GLOBAL: "/dev/null",
      CALLS: calls,
      FIX: fix,
      RELEASE_POLL_SECONDS: "0",
      ...env,
    },
  });
  const all = existsSync(calls) ? readFileSync(calls, "utf8").split("\n").filter(Boolean) : [];
  const tagsFile = path.join(fix, "tags-at-dispatch");
  return {
    code: r.status,
    stdout: r.stdout,
    stderr: r.stderr,
    dispatches: all.filter((l) => l.startsWith("gh workflow run")),
    reads: all.filter((l) => l.includes("check-runs")).length,
    tagsAtDispatch: existsSync(tagsFile) ? readFileSync(tagsFile, "utf8") : null,
    curl: all.filter((l) => l.startsWith("curl")),
  };
};
const production = () => git(origin, "rev-parse", "refs/heads/production");
const tags = () => git(origin, "tag", "--list");
const sh = (i: number) => (commits[i] ?? "").slice(0, 7);

describe("release.sh hosted run", { timeout: 30_000 }, () => {
  it("starts nothing and releases when ci and e2e are green", () => {
    answers(green(1, 2));
    const r = release();
    expect(r.code).toBe(0);
    expect(r.dispatches).toEqual([]);
    expect(r.tagsAtDispatch).toBeNull();
    expect(production()).toBe(commits[2]);
    expect(r.curl).toEqual([]);
  });

  it("refuses at the start without --yes when stdin is not a terminal", () => {
    answers(green(1, 2));
    const r = release({}, undefined, []);
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("Not released: run this in a real terminal.");
    expect(r.reads).toBe(0);
    expect(production()).toBe(commits[0]);
  });

  it.each([
    ["the newest commit", 2],
    ["an older commit of main", 1],
  ])("tags, dispatches once, waits and releases %s", (_name, index) => {
    answers([], [], pending("queued", 1, 2), pending("in_progress", 1, 2), green(1, 2));
    const r = release({}, index === 2 ? undefined : commits[index]);
    const tag = `release-check-${sh(index)}`;
    expect(r.code).toBe(0);
    expect(r.dispatches).toEqual([`gh workflow run ci.yml --ref ${tag}`]);
    expect(r.tagsAtDispatch).toContain(`${commits[index]}\trefs/tags/${tag}`);
    expect(r.stdout).toContain(`No green ci and e2e on ${sh(index)}: starting the hosted run`);
    expect(production()).toBe(commits[index]);
    expect(tags()).toBe("");
    expect(r.curl).toEqual([]);
  });

  it("refuses when the started run ends red and removes the tag", () => {
    answers([], [checkRun({ id: 1, name: "ci", conclusion: "failure" }), ...green(1, 2).slice(1)]);
    const r = release();
    expect(r.code).toBe(1);
    expect(r.dispatches).toHaveLength(1);
    expect(r.stderr).toContain(`Not released: ci is failure on ${sh(2)}.`);
    expect(production()).toBe(commits[0]);
    expect(tags()).toBe("");
    expect(r.curl).toEqual([]);
  });

  it("waits for a run in progress without starting one or pushing a tag", () => {
    answers(pending("in_progress", 1, 2), pending("queued", 1, 2), green(1, 2));
    const r = release();
    expect(r.code).toBe(0);
    expect(r.dispatches).toEqual([]);
    expect(r.tagsAtDispatch).toBeNull();
    expect(tags()).toBe("");
    expect(production()).toBe(commits[2]);
    expect(r.curl).toEqual([]);
  });

  it("gives up after RELEASE_MAX_POLLS polls (reads: 1 before the dispatch plus the polls)", () => {
    answers([], pending("in_progress", 1, 2));
    const r = release({ RELEASE_MAX_POLLS: "3" });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(`Not released: the hosted run on ${sh(2)} did not finish in time.`);
    expect(r.reads).toBe(4);
    expect(production()).toBe(commits[0]);
    expect(tags()).toBe("");
    expect(r.curl).toEqual([]);
  });

  it("does not let an old completed pair end the wait after a dispatch", () => {
    const old = [
      checkRun({ id: 1, name: "ci" }),
      checkRun({ id: 2, name: "e2e", conclusion: "failure" }),
    ];
    answers(old, old, pending("queued", 3, 4), green(3, 4));
    const r = release();
    expect(r.code).toBe(0);
    expect(r.dispatches).toHaveLength(1);
    expect(r.reads).toBeGreaterThanOrEqual(4);
    expect(production()).toBe(commits[2]);
    expect(tags()).toBe("");
    expect(r.curl).toEqual([]);
  });

  it("refuses and removes the tag when the dispatch is refused", () => {
    answers([]);
    const r = release({ GH_RUN_EXIT: "1" });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(`Not released: could not start the hosted run on ${sh(2)}.`);
    expect(production()).toBe(commits[0]);
    expect(tags()).toBe("");
    expect(r.curl).toEqual([]);
  });

  it("does not count an older e2e success once a newer e2e failed", () => {
    const start = [
      checkRun({ id: 1, name: "ci" }),
      checkRun({ id: 2, name: "e2e" }),
      checkRun({ id: 3, name: "e2e", conclusion: "failure" }),
    ];
    const end = [
      ...start,
      checkRun({ id: 4, name: "ci" }),
      checkRun({ id: 5, name: "e2e", conclusion: "failure" }),
    ];
    answers(start, end);
    const r = release();
    expect(r.code).toBe(1);
    expect(r.dispatches).toHaveLength(1);
    expect(r.stderr).toContain(`Not released: e2e is failure on ${sh(2)}.`);
    expect(production()).toBe(commits[0]);
    expect(tags()).toBe("");
    expect(r.curl).toEqual([]);
  });

  it("starts nothing and lets the existing check refuse a failed third check run", () => {
    answers([...green(1, 2), checkRun({ id: 3, name: "lint", conclusion: "failure" })]);
    const r = release();
    expect(r.code).toBe(1);
    expect(r.dispatches).toEqual([]);
    expect(r.stderr).toContain("lint=failure");
    expect(production()).toBe(commits[0]);
    expect(r.curl).toEqual([]);
  });
});

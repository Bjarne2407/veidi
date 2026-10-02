import { spawnSync } from "node:child_process";
import {
  copyFileSync,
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
const which = (name: string) =>
  spawnSync("sh", ["-c", `command -v ${name}`], { encoding: "utf8" }).stdout.trim();
const gitBin = which("git");
const jqBin = which("jq");

const HEAD = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
const OLD = "0000000fffffffffffffffffffffffffffffffff";
const short = HEAD.slice(0, 7);
const PR = "7";

// gh answers from files in $FIX; every call is recorded on one line.
const ghStub = `#!/usr/bin/env bash
echo "gh $*" >> "$CALLS"
read_file() { if [ -f "$FIX/$1" ]; then cat "$FIX/$1"; else echo "[]"; fi; }
case "$1 $2" in
  "pr view") read_file view.json ;;
  "pr checks") read_file checks.json; exit "\${GH_CHECKS_EXIT:-0}" ;;
  "pr merge") exit "\${GH_MERGE_EXIT:-0}" ;;
  "api repos/{owner}/{repo}/commits/"*) sha=\${2#*/commits/}; read_file "statuses-\${sha%%/*}.json" ;;
  "api repos/{owner}/{repo}/pulls/"*) read_file files.json ;;
  *) echo "unexpected gh call: $*" >&2; exit 99 ;;
esac
`;
const pnpmStub = `#!/usr/bin/env bash
echo "pnpm $*" >> "$CALLS"
echo "stdin: $(cat)" >> "$CALLS"
exit "\${PNPM_EXIT:-0}"
`;

interface Status {
  id: number;
  context: string;
  state: string;
  description: string;
}
const status = (s: Partial<Status> & { id: number }): Status => ({
  context: "local-gate",
  state: "success",
  description: "full in 1m 2s",
  ...s,
});
const view = (v: { state?: string; title?: string; labels?: string[] } = {}) => ({
  state: v.state ?? "OPEN",
  headRefOid: HEAD,
  title: v.title ?? "feat(x): add y",
  labels: (v.labels ?? []).map((name) => ({ name })),
});
const gateCheck = { name: "local-gate", bucket: "pass" };
const file = (filename: string, previous_filename?: string) => ({ filename, previous_filename });

let dir = "";
let fix = "";
let calls = "";

const put = (name: string, data: unknown) => {
  writeFileSync(path.join(fix, name), JSON.stringify(data));
};

beforeEach(() => {
  dir = realpathSync(mkdtempSync(path.join(tmpdir(), "merge-green-")));
  fix = path.join(dir, "fix");
  calls = path.join(dir, "calls");
  mkdirSync(fix);
  mkdirSync(path.join(dir, "bin"));
  mkdirSync(path.join(dir, "repo", "scripts"), { recursive: true });
  const init = spawnSync("git", ["init", "-q"], {
    cwd: path.join(dir, "repo"),
    encoding: "utf8",
    env: { NODE_ENV: "test", PATH: path.dirname(gitBin), GIT_CONFIG_GLOBAL: "/dev/null" },
  });
  if (init.status !== 0) throw new Error(`git init: ${init.stderr}`);
  for (const f of ["merge-when-green.sh", "change-class.sh"]) {
    copyFileSync(path.join(root, "scripts", f), path.join(dir, "repo", "scripts", f));
  }
  // Only these binaries are reachable: git and jq are linked in, the real gh is not.
  symlinkSync(gitBin, path.join(dir, "bin", "git"));
  symlinkSync(jqBin, path.join(dir, "bin", "jq"));
  writeFileSync(path.join(dir, "bin", "gh"), ghStub, { mode: 0o755 });
  writeFileSync(path.join(dir, "bin", "pnpm"), pnpmStub, { mode: 0o755 });
  put("view.json", view());
  put("checks.json", [gateCheck]);
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const run = (env: Record<string, string> = {}) => {
  const r = spawnSync("bash", ["scripts/merge-when-green.sh", PR], {
    cwd: path.join(dir, "repo"),
    encoding: "utf8",
    env: {
      NODE_ENV: "test",
      PATH: [path.join(dir, "bin"), "/usr/bin", "/bin"].join(":"),
      GIT_CONFIG_GLOBAL: "/dev/null",
      CALLS: calls,
      FIX: fix,
      ...env,
    },
  });
  const all = existsSync(calls) ? readFileSync(calls, "utf8").split("\n").filter(Boolean) : [];
  return {
    code: r.status,
    stdout: r.stdout,
    stderr: r.stderr,
    calls: all,
    gh: all.filter((l) => l.startsWith("gh ")),
    merges: all.filter((l) => l.startsWith("gh pr merge")),
  };
};
type Result = ReturnType<typeof run>;
const statusCalls = (r: Result) => r.gh.filter((l) => l.includes("/statuses"));
const filesCalls = (r: Result) => r.gh.filter((l) => l.includes("/files"));

// One stderr line, exit 1, no "merged" line on stdout.
const failed = (r: Result, line: string) => {
  expect(r.code).toBe(1);
  expect(r.stderr).toBe(`PR #${PR} not merged: ${line}\n`);
  expect(r.stdout).not.toContain("merged.");
};
const refused = (r: Result, line: string) => {
  failed(r, line);
  expect(r.merges).toEqual([]);
};
const statusesOnHead = (r: Result) => {
  expect(statusCalls(r)).toEqual([
    `gh api repos/{owner}/{repo}/commits/${HEAD}/statuses?per_page=100`,
  ]);
};
const noGate = `no local-gate on ${short}. Run bash scripts/local-gate.sh in its worktree.`;

describe("merge-when-green.sh local-gate status", { timeout: 30_000 }, () => {
  it("refuses a PR with no status and says how to get one", () => {
    const r = run();
    refused(r, noGate);
    statusesOnHead(r);
  });

  it("refuses when the only local-gate success is on an older commit", () => {
    put(`statuses-${OLD}.json`, [status({ id: 1 })]);
    const r = run();
    refused(r, noGate);
    statusesOnHead(r);
  });

  it.each([
    ["newest first", [status({ id: 9, state: "failure" }), status({ id: 3 })]],
    ["newest last", [status({ id: 3 }), status({ id: 9, state: "failure" })]],
  ])("refuses a newest failure after an older success (%s)", (_name, list) => {
    put(`statuses-${HEAD}.json`, list);
    const r = run();
    refused(r, `local-gate is failure on ${short}.`);
    statusesOnHead(r);
  });

  it.each([
    ["newest first", [status({ id: 9, context: "other", state: "failure" }), status({ id: 3 })]],
    ["newest last", [status({ id: 3 }), status({ id: 9, context: "other", state: "failure" })]],
  ])("ignores a newer status of another context (%s)", (_name, list) => {
    put(`statuses-${HEAD}.json`, list);
    const r = run();
    expect(r.code).toBe(0);
    statusesOnHead(r);
    expect(r.stdout).toContain(`PR #${PR} merged.`);
  });

  it("refuses a description that starts with neither class", () => {
    put(`statuses-${HEAD}.json`, [status({ id: 1, description: "content in 1m 2s" })]);
    const r = run();
    refused(r, `local-gate on ${short} names no class.`);
    statusesOnHead(r);
  });
});

describe("merge-when-green.sh docs runs", { timeout: 30_000 }, () => {
  beforeEach(() => {
    put(`statuses-${HEAD}.json`, [status({ id: 1, description: "docs in 0m 5s" })]);
  });

  it.each([
    ["a source file", [file("docs/a.md"), file("src/x.ts")], "src/x.ts"],
    ["a content file", [file("docs/a.md"), file("content/unit-01.json")], "content/unit-01.json"],
    ["a docs file renamed from source", [file("docs/x.md", "src/x.ts")], "src/x.ts"],
  ])("refuses a docs run when the PR has %s", (_name, files, bad) => {
    put("files.json", files);
    const r = run();
    refused(r, `local-gate on ${short} is a docs run, but ${bad} is not a docs file.`);
    statusesOnHead(r);
    expect(filesCalls(r)).toEqual([`gh api repos/{owner}/{repo}/pulls/${PR}/files --paginate`]);
  });

  it("merges a docs run when every file is a docs file, spaces included", () => {
    put("files.json", [file("docs/a b.md"), file("README.md"), file("docs/new.md", "docs/old.md")]);
    const r = run();
    expect(r.code).toBe(0);
    expect(r.stdout).toContain(`PR #${PR} merged.`);
    statusesOnHead(r);
    expect(filesCalls(r)).toEqual([`gh api repos/{owner}/{repo}/pulls/${PR}/files --paginate`]);
  });

  it("reads every page of --paginate output, which is several arrays in a row", () => {
    const pages = [[file("docs/a.md"), file("docs/b.md")], [file("src/x.ts")]];
    writeFileSync(path.join(fix, "files.json"), pages.map((p) => JSON.stringify(p)).join("\n"));
    const r = run();
    refused(r, `local-gate on ${short} is a docs run, but src/x.ts is not a docs file.`);
    statusesOnHead(r);
  });
});

describe("merge-when-green.sh other gates", { timeout: 30_000 }, () => {
  beforeEach(() => {
    put(`statuses-${HEAD}.json`, [status({ id: 1 })]);
  });

  it("does not list the PR's files for a full run", () => {
    const r = run();
    expect(r.code).toBe(0);
    statusesOnHead(r);
    expect(filesCalls(r)).toEqual([]);
  });

  it.each([
    ["failed", "fail"],
    ["pending", "pending"],
  ])("refuses another check that is %s and names it", (_name, bucket) => {
    put("checks.json", [gateCheck, { name: "ci", bucket: "pass" }, { name: "lint-pr", bucket }]);
    const r = run();
    refused(r, `lint-pr=${bucket}.`);
    statusesOnHead(r);
  });

  it.each([
    ["absent", undefined],
    ["empty", []],
    ["without local-gate", [{ name: "ci", bucket: "pass" }]],
  ])("refuses when the checks list is %s, as if the read had failed", (_name, list) => {
    if (list === undefined) rmSync(path.join(fix, "checks.json"));
    else put("checks.json", list);
    const r = run();
    refused(r, "the PR's checks could not be read.");
    statusesOnHead(r);
  });

  it("ignores the exit code of gh pr checks when the list names local-gate", () => {
    const r = run({ GH_CHECKS_EXIT: "8" });
    expect(r.code).toBe(0);
    statusesOnHead(r);
    expect(r.merges).toHaveLength(1);
  });

  it("refuses a title commitlint rejects and hands it the title on stdin", () => {
    put("view.json", view({ title: "Bad title" }));
    const r = run({ PNPM_EXIT: "1" });
    refused(r, "the title does not pass commitlint.");
    expect(r.calls).toContain("pnpm exec commitlint");
    expect(r.calls).toContain("stdin: Bad title");
    statusesOnHead(r);
  });

  it("refuses the review:blocking label", () => {
    put("view.json", view({ labels: ["x", "review:blocking"] }));
    const r = run();
    refused(r, "review has blocking findings.");
    statusesOnHead(r);
  });

  it("refuses a closed PR before asking for statuses", () => {
    put("view.json", view({ state: "CLOSED" }));
    const r = run();
    refused(r, "it is closed.");
    expect(statusCalls(r)).toEqual([]);
  });

  it("fails and prints no merged line when gh pr merge fails", () => {
    const r = run({ GH_MERGE_EXIT: "1" });
    failed(r, "gh pr merge failed.");
    statusesOnHead(r);
    expect(r.merges).toHaveLength(1);
  });

  it("merges once, pinned to the head commit, without deleting the branch", () => {
    const r = run();
    expect(r.code).toBe(0);
    statusesOnHead(r);
    expect(r.merges).toEqual([`gh pr merge ${PR} --squash --match-head-commit ${HEAD}`]);
    expect(r.stdout).toContain(`PR #${PR} merged.`);
    expect(r.calls.join("\n")).not.toContain("--delete-branch");
    expect(r.calls).toContain("stdin: feat(x): add y");
  });
});

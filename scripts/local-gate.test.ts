import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

const root = path.resolve(import.meta.dirname, "..");
const gitDir = path.dirname(
  spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim(),
);

// Stand-ins for the scripts the gate runs: they record name and arguments, optionally do a side
// effect (CI_LOCAL_DO) and exit with the code the case sets.
const standIn = (name: string, exit: string, extra = "") => `#!/usr/bin/env bash
echo "${name} $*" >> "$CALLS"
${extra}
exit "\${${exit}:-0}"
`;
const sideEffects = `
G="git -c commit.gpgsign=false -c user.name=t -c user.email=t@t"
case "\${CI_LOCAL_DO:-}" in
  untracked) echo x > junk.txt ;;
  commit) $G commit -q --allow-empty -m side ;;
  push)
    $G clone -q "$ORIGIN" "$ORIGIN.other" && cd "$ORIGIN.other" && $G checkout -q "$BRANCH" &&
      $G commit -q --allow-empty -m other && $G push -q origin "$BRANCH" ;;
esac`;
const stubs: Record<string, string> = {
  gh: standIn("gh", "GH_EXIT"),
  gitleaks: standIn("gitleaks", "GITLEAKS_EXIT"),
  pnpm: `#!/usr/bin/env bash
echo "pnpm $*" >> "$CALLS"
case "$1" in
  format:check) exit "\${PNPM_FORMAT_EXIT:-0}" ;;
  install) exit "\${PNPM_INSTALL_EXIT:-0}" ;;
esac
`,
};

let dir = "";
let clone = "";
let origin = "";
let calls = "";

const git = (cwd: string, ...args: string[]) => {
  const r = spawnSync(
    "git",
    ["-c", "commit.gpgsign=false", "-c", "user.name=t", "-c", "user.email=t@t", ...args],
    {
      cwd,
      encoding: "utf8",
      env: { NODE_ENV: "test", PATH: `${gitDir}:/usr/bin:/bin`, GIT_CONFIG_GLOBAL: "/dev/null" },
    },
  );
  if (r.status !== 0) throw new Error(`git ${args.join(" ")}: ${r.stderr}`);
  return r.stdout.trim();
};
const commitFile = (file: string, content = "x") => {
  mkdirSync(path.dirname(path.join(clone, file)), { recursive: true });
  writeFileSync(path.join(clone, file), content);
  git(clone, "add", "-A");
  git(clone, "commit", "-q", "-m", `add ${file}`);
};
const push = () => git(clone, "push", "-q", "origin", "pr/x");
const commitAndPush = (file: string) => {
  commitFile(file);
  push();
};

beforeEach(() => {
  dir = realpathSync(mkdtempSync(path.join(tmpdir(), "local-gate-")));
  origin = path.join(dir, "origin.git");
  clone = path.join(dir, "clone");
  calls = path.join(dir, "calls");
  git(dir, "init", "-q", "--bare", "-b", "main", origin);
  git(dir, "init", "-q", "-b", "main", clone);
  git(clone, "remote", "add", "origin", origin);
  mkdirSync(path.join(clone, "scripts"));
  for (const f of ["local-gate.sh", "change-class.sh"]) {
    copyFileSync(path.join(root, "scripts", f), path.join(clone, "scripts", f));
  }
  writeFileSync(
    path.join(clone, "scripts", "ci-local.sh"),
    standIn("ci-local.sh", "CI_LOCAL_EXIT", sideEffects),
  );
  writeFileSync(path.join(clone, "scripts", "e2e.sh"), standIn("e2e.sh", "E2E_EXIT"));
  mkdirSync(path.join(clone, "src"));
  writeFileSync(path.join(clone, "src", "x.ts"), "export {};\n");
  git(clone, "add", "-A");
  git(clone, "commit", "-q", "-m", "init");
  git(clone, "push", "-q", "origin", "main");
  git(clone, "checkout", "-q", "-b", "pr/x");
  mkdirSync(path.join(dir, "bin"));
  for (const [name, source] of Object.entries(stubs)) {
    writeFileSync(path.join(dir, "bin", name), source, { mode: 0o755 });
  }
});

afterEach(() => {
  rmSync(dir, { recursive: true, force: true });
});

const run = (env: Record<string, string> = {}) => {
  const r = spawnSync("bash", ["scripts/local-gate.sh"], {
    cwd: clone,
    encoding: "utf8",
    env: {
      NODE_ENV: "test",
      PATH: [path.join(dir, "bin"), gitDir, "/usr/bin", "/bin"].join(":"),
      GIT_CONFIG_GLOBAL: "/dev/null",
      CALLS: calls,
      ORIGIN: origin,
      BRANCH: "pr/x",
      ...env,
    },
  });
  return {
    code: r.status,
    stdout: r.stdout,
    stderr: r.stderr,
    calls: existsSync(calls) ? readFileSync(calls, "utf8").split("\n").filter(Boolean) : [],
  };
};
const ghCalls = (c: string[]) => c.filter((l) => l.startsWith("gh "));
const fullOrder = [
  "pnpm install --frozen-lockfile",
  "ci-local.sh ",
  "gitleaks git --redact --no-banner --log-opts=origin/main..HEAD",
  "e2e.sh --forbid-only",
];

describe("local-gate.sh refusals", { timeout: 30_000 }, () => {
  it.each([
    [
      "a modified tracked file",
      () => {
        writeFileSync(path.join(clone, "src", "x.ts"), "changed");
      },
    ],
    [
      "an untracked file",
      () => {
        writeFileSync(path.join(clone, "new.txt"), "x");
      },
    ],
  ])("refuses %s before any step runs", (_name, dirty) => {
    commitAndPush("src/y.ts");
    dirty();
    const r = run();
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/^local-gate not written: .*not clean/);
    expect(r.calls).toEqual([]);
  });

  it.each([
    [
      "a second commit that is not pushed",
      false,
      () => {
        commitFile("src/z.ts");
      },
    ],
    ["a branch that was never pushed", true, () => undefined],
    [
      "an origin branch that is ahead of HEAD",
      false,
      () => {
        commitFile("src/z.ts");
        push();
        git(clone, "reset", "-q", "--hard", "HEAD~1");
      },
    ],
  ])("refuses %s and names the ref", (_name, neverPushed, arrange) => {
    if (neverPushed) commitFile("src/y.ts");
    else commitAndPush("src/y.ts");
    arrange();
    const r = run();
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/^local-gate not written: .*refs\/remotes\/origin\/pr\/x/);
    expect(r.calls).toEqual([]);
  });

  it("refuses a detached HEAD that is not origin/main", () => {
    commitAndPush("src/y.ts");
    git(clone, "checkout", "-q", "--detach");
    const r = run();
    expect(r.code).toBe(1);
    expect(r.stderr).toMatch(/^local-gate not written: .*refs\/remotes\/origin\/main/);
    expect(r.calls).toEqual([]);
  });
});

describe("local-gate.sh classes and steps", { timeout: 30_000 }, () => {
  it("runs only format:check and gitleaks for a docs diff", () => {
    commitFile("docs/a.md");
    commitFile("README.md");
    push();
    const r = run();
    expect(r.code).toBe(0);
    expect(r.calls.slice(0, 2)).toEqual([
      "pnpm format:check",
      "gitleaks git --redact --no-banner --log-opts=origin/main..HEAD",
    ]);
    expect(r.calls).toHaveLength(3);
    expect(ghCalls(r.calls)[0]).toContain("description=docs in ");
  });

  it.each([
    [
      "only a content file",
      () => {
        commitFile("content/unit-01.json");
      },
    ],
    [
      "a source file",
      () => {
        commitFile("src/new.ts");
      },
    ],
    [
      "a source file renamed into docs",
      () => {
        mkdirSync(path.join(clone, "docs"));
        git(clone, "mv", "src/x.ts", "docs/x.md");
        git(clone, "commit", "-q", "-m", "move");
      },
    ],
  ])("runs every step in order for %s and reports full", (_name, arrange) => {
    arrange();
    push();
    const r = run();
    expect(r.code).toBe(0);
    expect(r.calls.slice(0, 4)).toEqual(fullOrder);
    expect(ghCalls(r.calls)[0]).toContain("description=full in ");
  });

  it.each([
    ["src/y.ts", "install", { PNPM_INSTALL_EXIT: "1" }, 1],
    ["src/y.ts", "ci-local", { CI_LOCAL_EXIT: "1" }, 2],
    ["src/y.ts", "gitleaks", { GITLEAKS_EXIT: "1" }, 3],
    ["src/y.ts", "e2e", { E2E_EXIT: "1" }, 4],
    ["docs/a.md", "format:check", { PNPM_FORMAT_EXIT: "1" }, 1],
    ["docs/a.md", "gitleaks", { GITLEAKS_EXIT: "1" }, 2],
  ])("stops at a red step: %s changed, %s red", (file, name, env, count) => {
    commitAndPush(file);
    const r = run(env);
    expect(r.code).toBe(1);
    expect(r.calls).toHaveLength(count);
    expect(r.calls.some((c) => c.startsWith("gh "))).toBe(false);
    expect(r.stderr).toContain(name);
    if (name === "gitleaks") expect(r.stderr).toContain("rotate");
  });
});

describe("local-gate.sh status", { timeout: 30_000 }, () => {
  it("sends one success status for the full HEAD sha and nothing else to gh", () => {
    commitAndPush("src/y.ts");
    const r = run();
    expect(r.code).toBe(0);
    const sha = git(clone, "rev-parse", "HEAD");
    expect(sha).toMatch(/^[0-9a-f]{40}$/);
    const gh = ghCalls(r.calls);
    expect(gh).toHaveLength(1);
    expect(gh[0]).toMatch(
      new RegExp(
        `^gh api -X POST repos/\\{owner\\}/\\{repo\\}/statuses/${sha} -f state=success -f context=local-gate -f description=full in \\d+m \\d+s$`,
      ),
    );
    expect(r.stdout).toContain(`local-gate: success on ${sha} (full in `);
  });

  it("exits non-zero when gh fails", () => {
    commitAndPush("src/y.ts");
    const r = run({ GH_EXIT: "1" });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain("gh could not write");
  });

  it.each([
    ["an untracked file", "untracked", "working tree changed"],
    ["a commit", "commit", "HEAD moved"],
    ["a push from another clone", "push", "origin/pr/x moved"],
  ])("writes no status when a step leaves %s", (_name, doing, reason) => {
    commitAndPush("src/y.ts");
    const r = run({ CI_LOCAL_DO: doing });
    expect(r.code).toBe(1);
    expect(r.stderr).toContain(reason);
    expect(ghCalls(r.calls)).toEqual([]);
  });
});

describe("local-gate.sh on main", { timeout: 30_000 }, () => {
  it.each([
    ["on main", () => git(clone, "checkout", "-q", "main")],
    ["detached at origin/main", () => git(clone, "checkout", "-q", "--detach", "origin/main")],
  ])("runs the full class %s and gitleaks scans the whole history", (_name, arrange) => {
    arrange();
    const r = run();
    expect(r.code).toBe(0);
    expect(r.calls.slice(0, 4)).toEqual([
      fullOrder[0],
      fullOrder[1],
      "gitleaks git --redact --no-banner",
      fullOrder[3],
    ]);
    expect(r.calls.join("\n")).not.toContain("--log-opts");
    expect(ghCalls(r.calls)[0]).toContain(`statuses/${git(clone, "rev-parse", "HEAD")} `);
  });
});

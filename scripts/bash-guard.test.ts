import { spawnSync } from "node:child_process";
import { mkdtempSync, realpathSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterAll, beforeAll, describe, expect, it } from "vitest";

const hook = path.resolve(import.meta.dirname, "..", ".claude", "hooks", "bash-guard.mjs");
const gitBin = spawnSync("sh", ["-c", "command -v git"], { encoding: "utf8" }).stdout.trim();

// Explicit env for every child: never inherit GIT_DIR and friends from a git hook.
const shield = {
  NODE_ENV: "test" as const,
  PATH: [path.dirname(gitBin), "/usr/bin", "/bin"].join(":"),
  GIT_CONFIG_GLOBAL: "/dev/null",
};

const SHA = "a1b2c3d4e5f60718293a4b5c6d7e8f9012345678";
const STATUS = "Only scripts/local-gate.sh writes the local-gate status (B10).";
const MERGE = "Only scripts/merge-when-green.sh merges a PR (B5).";
const WORKFLOW = "Start the hosted workflow only from the main checkout on main (B10).";
const RUN_MERGE = "Merge from the main checkout, not from a worktree (B5).";

const dirs: string[] = [];
let prRepo = "";
let mainRepo = "";
let detachedRepo = "";
let prWorktree = "";
let detachedWorktree = "";

// A linked worktree of `repo`, the way the orchestrator adds a plan worktree.
function addWorktree(repo: string, args: string[]): string {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), "bash-guard-wt-")));
  dirs.push(dir);
  spawnSync(gitBin, ["worktree", "add", "-q", ...args, dir], { cwd: repo, env: shield });
  return dir;
}

function makeRepo(branch: string, detach = false): string {
  const dir = realpathSync(mkdtempSync(path.join(tmpdir(), "bash-guard-")));
  dirs.push(dir);
  const run = (args: string[]) =>
    spawnSync(gitBin, args, { cwd: dir, env: shield, encoding: "utf8" });
  run(["init", "-q", "-b", branch]);
  run([
    "-c",
    "user.name=t",
    "-c",
    "user.email=t@example.com",
    "-c",
    "commit.gpgsign=false",
    "commit",
    "-q",
    "--allow-empty",
    "-m",
    "init",
  ]);
  if (detach) run(["checkout", "-q", "--detach"]);
  return dir;
}

function runHook(command: string, cwd: string) {
  const result = spawnSync(process.execPath, [hook], {
    input: JSON.stringify({ tool_input: { command }, cwd }),
    env: shield,
    encoding: "utf8",
  });
  return { stdout: result.stdout, status: result.status };
}

function decision(command: string, cwd: string) {
  const { stdout } = runHook(command, cwd);
  const out = JSON.parse(stdout) as {
    hookSpecificOutput: { permissionDecision: string; permissionDecisionReason: string };
  };
  return out.hookSpecificOutput;
}

function expectDenied(command: string, cwd: string, reason: string) {
  const out = decision(command, cwd);
  expect(out.permissionDecision).toBe("deny");
  expect(out.permissionDecisionReason).toBe(reason);
}

function expectAllowed(command: string, cwd: string) {
  expect(runHook(command, cwd)).toEqual({ stdout: "", status: 0 });
}

beforeAll(() => {
  prRepo = makeRepo("pr/x");
  mainRepo = makeRepo("main");
  detachedRepo = makeRepo("pr/y", true);
  prWorktree = addWorktree(mainRepo, ["-b", "pr/w"]);
  detachedWorktree = addWorktree(mainRepo, ["--detach"]);
});

afterAll(() => {
  for (const dir of dirs) rmSync(dir, { recursive: true, force: true });
});

const statusWrite = `gh api -X POST repos/o/r/statuses/${SHA} -f state=success`;

describe("bash-guard: local-gate status writes", () => {
  it.each([
    `gh api -X POST repos/o/r/statuses/${SHA} -f state=success -f context=local-gate`,
    `gh api repos/o/r/statuses/${SHA} -f state=success -f context=local-gate`,
    `gh api -X POST "repos/{owner}/{repo}/statuses/$sha" -f state=success -f context=local-gate`,
    `gh api -X POST "repos/{owner}/{repo}/statuses/$(git rev-parse HEAD)" -f state=success -f context=guard-test`,
    `sha=$(git rev-parse HEAD)\ngh api -X POST "repos/{owner}/{repo}/statuses/$sha" -f state=success`,
    `gh api -X POST repos/o/r/statuses/"$(git rev-parse HEAD)" -f state=success -f context=local-gate`,
    `gh api -X POST repos/o/r/statuses/"$sha" -f state=success -f context=local-gate`,
    `gh api -X POST repos/o/r/statuses/'${SHA}' -f state=success -f context=local-gate`,
    `gh api -X POST "repos/{owner}/{repo}/statuses/"$(git rev-parse HEAD) -f state=success`,
    `gh api -X POST \\\n"repos/{owner}/{repo}/statuses/$sha" -f state=success -f context=local-gate`,
    `cd x && ${statusWrite}`,
    `GH_PAGER= ${statusWrite}`,
    `if true; then ${statusWrite}; fi`,
    `curl -X POST https://api.github.com/repos/o/r/statuses/${SHA}`,
  ])("denies %s", (command) => {
    expectDenied(command, prRepo, STATUS);
  });

  it("denies a status write from the main checkout too", () => {
    expectDenied(statusWrite, mainRepo, STATUS);
  });

  it.each([
    "gh api repos/o/r/check-runs -f name=ci",
    "gh api -X POST repos/o/r/check-runs",
    "gh api -XPOST repos/o/r/check-runs",
    "gh api --method PATCH repos/o/r/check-runs/1",
    "gh api repos/o/r/check-runs -F name=ci",
    "gh api repos/o/r/check-runs --field name=ci",
    "gh api repos/o/r/check-runs --raw-field name=ci",
    "gh api repos/o/r/check-runs --input body.json",
    "curl -X POST https://api.github.com/repos/o/r/check-runs",
    "curl -d @body.json https://api.github.com/repos/o/r/check-runs",
    "gh api --method PATCH repos/o/r/check-runs/1 -f conclusion=success",
  ])("denies %s", (command) => {
    expectDenied(command, prRepo, STATUS);
  });
});

describe("bash-guard: merging", () => {
  it.each([
    "gh pr merge 5 --squash",
    "gh pr -R o/r merge 5",
    "gh -R o/r pr merge 5",
    "gh pr --repo o/r merge 5 --squash",
    "gh api -X PUT repos/o/r/pulls/5/merge",
    "gh api -X PUT \\\nrepos/o/r/pulls/5/merge",
    "curl -X PUT https://api.github.com/repos/o/r/pulls/5/merge",
    `gh api graphql -f query='mutation { mergePullRequest(input: {pullRequestId: "x"}) { clientMutationId } }'`,
    `gh api graphql -f query='mutation { enablePullRequestAutoMerge(input: {pullRequestId: "x"}) { clientMutationId } }'`,
    "gh api repos/o/r/merges -f base=main -f head=pr/40-x",
    `gh api -X PATCH repos/o/r/git/refs/heads/main -f sha=${SHA}`,
    'gh pr edit 5 --body "see gh pr merge 5"',
    'grep -n "gh pr merge" scripts/merge-when-green.sh',
  ])("denies %s", (command) => {
    expectDenied(command, prRepo, MERGE);
  });

  it("denies gh pr merge from the main checkout too", () => {
    expectDenied("gh pr merge 5 --squash", mainRepo, MERGE);
  });

  it("denies a quoted status write in a PR body with the status reason", () => {
    expectDenied(`gh pr edit 5 --body "${statusWrite}"`, prRepo, STATUS);
  });
});

describe("bash-guard: hosted workflow", () => {
  it.each([
    "gh workflow run ci.yml --ref main",
    "gh run rerun 1",
    "gh workflow -R o/r run ci.yml",
    "gh run -R o/r rerun 1",
    "gh api -X POST repos/o/r/actions/workflows/ci.yml/dispatches",
    "gh api -X POST \\\nrepos/o/r/actions/workflows/ci.yml/dispatches",
    "gh api -X POST repos/o/r/actions/runs/1/rerun",
    "gh api -X POST repos/o/r/actions/runs/1/rerun-failed-jobs",
    "curl -X POST https://api.github.com/repos/o/r/actions/workflows/ci.yml/dispatches",
  ])("denies %s off main", (command) => {
    expectDenied(command, prRepo, WORKFLOW);
  });

  it("denies the workflow start on a detached HEAD", () => {
    expectDenied("gh workflow run ci.yml --ref main", detachedRepo, WORKFLOW);
  });

  it.each([
    "gh workflow run ci.yml --ref main",
    "gh api -X POST repos/o/r/actions/workflows/ci.yml/dispatches",
  ])("allows %s from the main checkout", (command) => {
    expectAllowed(command, mainRepo);
  });
});

describe("bash-guard: running the merge script", () => {
  it.each([
    "bash scripts/merge-when-green.sh 5",
    "scripts/merge-when-green.sh 5",
    "./scripts/merge-when-green.sh 5",
    "cd x && bash scripts/merge-when-green.sh 5",
    "cd x && scripts/merge-when-green.sh 5",
    "bash \\\nscripts/merge-when-green.sh 5",
    "echo start\nscripts/merge-when-green.sh 5",
    "FOO=1 bash scripts/merge-when-green.sh 5",
    "if true; then bash scripts/merge-when-green.sh 5; fi",
    "bash -x scripts/merge-when-green.sh 5",
    "zsh scripts/merge-when-green.sh 5",
    "sh scripts/merge-when-green.sh 5",
    "for i in 1; do scripts/merge-when-green.sh 5; done",
    "if false; then :; else scripts/merge-when-green.sh 5; fi",
    'bash "scripts/merge-when-green.sh" 5',
  ])("denies %s in a plan worktree", (command) => {
    expectDenied(command, prWorktree, RUN_MERGE);
  });

  it.each(["bash scripts/merge-when-green.sh 5", "scripts/merge-when-green.sh 5"])(
    "denies %s in a detached worktree",
    (command) => {
      expectDenied(command, detachedWorktree, RUN_MERGE);
    },
  );

  it("denies the merge script outside a git repo", () => {
    expectDenied("bash scripts/merge-when-green.sh 5", tmpdir(), RUN_MERGE);
  });

  it.each([
    "bash scripts/merge-when-green.sh 5",
    "scripts/merge-when-green.sh 5",
    "cd x && bash scripts/merge-when-green.sh 5",
  ])("allows %s from the main checkout on main", (command) => {
    expectAllowed(command, mainRepo);
  });

  it.each([
    ["a feature branch", () => prRepo],
    ["a detached HEAD", () => detachedRepo],
  ])("allows the merge script from the main checkout on %s", (_, repo) => {
    expectAllowed("bash scripts/merge-when-green.sh 5", repo());
  });

  it.each([
    "git add scripts/merge-when-green.sh",
    "cat scripts/merge-when-green.sh",
    "pnpm exec vitest run scripts/merge-when-green.test.ts",
  ])("allows %s off main", (command) => {
    expectAllowed(command, prRepo);
  });
});

describe("bash-guard: reads and ordinary commands stay allowed", () => {
  it.each([
    `gh api repos/o/r/commits/${SHA}/statuses`,
    `gh api repos/o/r/commits/${SHA}/status`,
    `gh api repos/o/r/commits/${SHA}/check-runs`,
    `gh api "repos/{owner}/{repo}/commits/${SHA}/statuses?per_page=100"`,
    `gh api "repos/{owner}/{repo}/commits/$(git rev-parse HEAD)/statuses" --jq '[.[] | select(.context == "local-gate")][0] | .state, .description'`,
    `gh api "repos/{owner}/{repo}/commits/${SHA}/check-runs?per_page=100" --jq '.check_runs'`,
    // A flag on another line is not a write flag of the read before it.
    `gh api repos/o/r/commits/${SHA}/check-runs\nls -f`,
    "gh pr checks 5",
    "gh pr view 5",
    "gh pr view 5 --json mergeable",
    "gh workflow list",
    "gh run watch 1",
    "gh pr view 5 --json state,headRefOid,title,labels",
    'gh pr create --title "build(harness): x" --body-file body.md',
    "gh pr edit 5 --body-file body.md",
    "gh run list -L 5",
    "gh run view 1 --json jobs",
    "bash scripts/local-gate.sh",
  ])("allows %s", (command) => {
    expectAllowed(command, prRepo);
  });
});

describe("bash-guard: existing rules", () => {
  it("still denies a push to main", () => {
    expect(decision("git push origin main", prRepo).permissionDecisionReason).toContain(
      "Never push to main.",
    );
  });

  it("still denies running release.sh", () => {
    expect(decision("bash scripts/release.sh", prRepo).permissionDecisionReason).toContain(
      "scripts/release.sh deploys to production: only Bjarne runs it.",
    );
  });
});

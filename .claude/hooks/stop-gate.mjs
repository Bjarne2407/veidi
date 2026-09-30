// Stop: a worker (a session in a plan worktree) can't stop while
// `pnpm typecheck` or the tests related to its changes fail. The main
// checkout is never blocked. Gives up after a few blocks so it can't loop.
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { currentPlanId, git, readHookInput, repoRoot } from "./lib.mjs";

const MAX_BLOCKS = 3;

const input = await readHookInput();
const cwd = input.cwd ?? process.cwd();
if (!currentPlanId(cwd)) process.exit(0);

const root = repoRoot(cwd);
const counter = path.join(tmpdir(), `veidi-stop-gate-${input.session_id ?? "unknown"}`);
const blocks = existsSync(counter) ? Number(readFileSync(counter, "utf8")) || 0 : 0;
if (input.stop_hook_active && blocks >= MAX_BLOCKS) process.exit(0);

const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: "utf8" });
const tail = (text) => text.trim().split("\n").slice(-40).join("\n");

const touched = [
  ...git(["diff", "--name-only", "origin/main...HEAD"], root).split("\n"),
  ...git(["diff", "--name-only", "HEAD"], root).split("\n"),
  ...git(["ls-files", "--others", "--exclude-standard"], root).split("\n"),
].filter(Boolean);
// Nothing changed in this worktree: nothing to verify.
if (touched.length === 0) process.exit(0);

const failures = [];
const typecheck = run("pnpm", ["typecheck"]);
if (typecheck.status !== 0) {
  const output = typecheck.stdout + typecheck.stderr;
  const hint = /Invalid environment variables/.test(output)
    ? "\nThis worktree has no .env.local: run `bash scripts/dev-db.sh`."
    : "";
  failures.push(`pnpm typecheck failed:\n${tail(output)}${hint}`);
}

const changed = touched.filter(
  (file) => /\.(ts|tsx|mjs)$/.test(file) && existsSync(path.join(root, file)),
);

if (changed.length > 0) {
  const tests = run("pnpm", [
    "exec",
    "vitest",
    "related",
    "--run",
    "--project",
    "unit",
    "--project",
    "ui",
    "--passWithNoTests",
    ...new Set(changed),
  ]);
  if (tests.status !== 0)
    failures.push(`Related tests failed:\n${tail(tests.stdout + tests.stderr)}`);
}

if (failures.length === 0) {
  writeFileSync(counter, "0");
  process.exit(0);
}
writeFileSync(counter, String(blocks + 1));
console.log(
  JSON.stringify({
    decision: "block",
    reason: `Not done yet: fix these before stopping (attempt ${blocks + 1} of ${MAX_BLOCKS}).\n\n${failures.join("\n\n")}`,
  }),
);

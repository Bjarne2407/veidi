// PostToolUse (Edit|Write|MultiEdit): Prettier and ESLint --fix on the edited
// file; whatever ESLint can't fix goes back to Claude (exit 2 + stderr).
import { spawnSync } from "node:child_process";
import { existsSync } from "node:fs";
import path from "node:path";

import { readHookInput, repoRoot } from "./lib.mjs";

const input = await readHookInput();
const file = input.tool_input?.file_path;
const cwd = input.cwd ?? process.cwd();
if (!file || !existsSync(file)) process.exit(0);

const root = repoRoot(cwd);
const rel = path.relative(root, path.resolve(cwd, file));
if (rel.startsWith("..") || /^(docs|drizzle|src\/generated|node_modules)\//.test(rel))
  process.exit(0);

const run = (cmd, args) => spawnSync(cmd, args, { cwd: root, encoding: "utf8" });

if (/\.(ts|tsx|mjs|js|json|jsonc|css|md|ya?ml)$/.test(rel)) {
  run("pnpm", ["exec", "prettier", "--write", "--ignore-unknown", "--log-level", "warn", rel]);
}

if (/\.(ts|tsx|mjs|js)$/.test(rel)) {
  const lint = run("pnpm", [
    "exec",
    "eslint",
    "--fix",
    "--max-warnings=0",
    "--format",
    "stylish",
    rel,
  ]);
  if (lint.status !== 0) {
    process.stderr.write(
      `ESLint still reports problems in ${rel} after --fix. Fix them:\n${lint.stdout}${lint.stderr}`,
    );
    process.exit(2);
  }
}

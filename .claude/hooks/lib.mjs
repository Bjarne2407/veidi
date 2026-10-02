// Shared helpers for the Claude Code hooks in this folder.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import path from "node:path";

export async function readHookInput() {
  let raw = "";
  for await (const chunk of process.stdin) raw += chunk;
  return raw ? JSON.parse(raw) : {};
}

// Output of a git command, or "" when it fails (e.g. outside a repo).
export function git(args, cwd) {
  const result = spawnSync("git", args, {
    cwd,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "ignore"],
  });
  return result.status === 0 ? result.stdout.trim() : "";
}

export function repoRoot(cwd) {
  return git(["rev-parse", "--show-toplevel"], cwd) || cwd;
}

// Plan id from a branch like pr/05-progress-reducer or pr/C4-units-1-4.
export function planIdFromBranch(branch) {
  const match = /^pr\/(\d{2}|C\d)-/.exec(branch ?? "");
  return match ? match[1] : null;
}

export function currentPlanId(cwd) {
  return planIdFromBranch(git(["branch", "--show-current"], cwd));
}

export function planFile(root, id) {
  const dir = path.join(root, "docs", "plans");
  if (id.startsWith("C")) return path.join(dir, "C-content.md");
  const name = readdirSync(dir).find((file) => file.startsWith(`${id}-`) && file.endsWith(".md"));
  return name ? path.join(dir, name) : null;
}

// Worktrees with a pr/NN-* branch are the open plans.
export function openPlanIds(cwd) {
  const out = git(["worktree", "list", "--porcelain"], cwd);
  return out
    .split("\n")
    .filter((line) => line.startsWith("branch refs/heads/"))
    .map((line) => planIdFromBranch(line.replace("branch refs/heads/", "")))
    .filter((id) => id !== null);
}

const FILE_EXT = /\.(ts|tsx|mjs|js|json|jsonc|css|md|png|svg|yml|yaml)$/;

// Paths a plan owns, from its "## Owns" section. "their tests" adds the
// .test/.int.test siblings; a bare directory means everything under it.
// Blocks that open with "Off limits" (bullet or paragraph) are skipped.
export function ownedPatterns(file) {
  if (!file || !existsSync(file)) return [];
  const text = readFileSync(file, "utf8");
  const raw = /^## Owns\n([\s\S]*?)(?=^## )/m.exec(text)?.[1] ?? "";
  const section = withoutOffLimits(raw);
  const tokens = [...section.matchAll(/`([^`\s]+)`/g)].map((m) => m[1]);
  const patterns = [];
  for (const token of tokens) {
    if (!token.includes("/") && !FILE_EXT.test(token)) continue;
    if (token.endsWith("/")) {
      patterns.push(`${token}**`);
      continue;
    }
    patterns.push(token);
    if (/their tests/.test(section)) patterns.push(...testSiblings(token));
  }
  return patterns;
}

const OFF_LIMITS = /^(?:- )?off limits(?:[:,]|$)/i;

// A block starts at a "- " bullet or after a blank line, and ends at the
// next start or blank line. Drop the blocks whose first line is "Off limits".
function withoutOffLimits(section) {
  const kept = [];
  let dropping = false;
  let afterBlank = true;
  for (const line of section.split("\n")) {
    const blank = line.trim() === "";
    if (blank) dropping = false;
    else if (afterBlank || line.startsWith("- ")) dropping = OFF_LIMITS.test(line);
    afterBlank = blank;
    if (!dropping) kept.push(line);
  }
  return kept.join("\n");
}

// x.ts → x.test.ts and x.int.test.ts (for a plan that owns "their tests").
function testSiblings(file) {
  const match = /^(.*)\.(ts|tsx)$/.exec(file);
  if (!match || file.includes("*")) return [];
  const [, base, ext] = match;
  return [`${base}.test.${ext}`, `${base}.int.test.${ext}`];
}

export function matches(relPath, pattern) {
  if (!pattern.includes("*")) return relPath === pattern;
  return path.matchesGlob(relPath, pattern);
}

export function isExact(pattern) {
  return !pattern.includes("*");
}

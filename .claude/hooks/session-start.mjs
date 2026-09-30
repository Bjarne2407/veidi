// SessionStart: in a plan worktree (branch pr/NN-slug), put the plan file
// into context so the session starts from it.
import { existsSync, readFileSync } from "node:fs";
import path from "node:path";

import { currentPlanId, planFile, readHookInput, repoRoot } from "./lib.mjs";

const input = await readHookInput();
const cwd = input.cwd ?? process.cwd();
const id = currentPlanId(cwd);
if (!id) process.exit(0);

const root = repoRoot(cwd);
const file = planFile(root, id);
if (!file || !existsSync(file)) {
  console.log(
    `Worktree for plan ${id}, but no plan file was found in docs/plans/. Escalate via docs/plans/blocked.md.`,
  );
  process.exit(0);
}
const rel = path.relative(root, file);
console.log(
  `You are in the worktree for plan ${id}. Your plan is ${rel}:\n\n${readFileSync(file, "utf8")}`,
);

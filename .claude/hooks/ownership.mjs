// PreToolUse (Edit|Write|MultiEdit|NotebookEdit): reject writes to a path that
// another open plan owns. Your own glob never beats another plan's exact file.
import path from "node:path";

import {
  currentPlanId,
  isExact,
  matches,
  openPlanIds,
  ownedPatterns,
  planFile,
  readHookInput,
  repoRoot,
} from "./lib.mjs";

const input = await readHookInput();
const target = input.tool_input?.file_path ?? input.tool_input?.notebook_path;
const cwd = input.cwd ?? process.cwd();
if (!target) process.exit(0);

const root = repoRoot(cwd);
const rel = path.relative(root, path.resolve(cwd, target)).split(path.sep).join("/");
if (rel.startsWith("..")) process.exit(0);

const mine = currentPlanId(cwd);
const own = mine ? ownedPatterns(planFile(root, mine)) : [];
const ownsIt = own.some((p) => matches(rel, p));

for (const other of openPlanIds(cwd)) {
  if (other === mine) continue;
  const hit = ownedPatterns(planFile(root, other)).find((p) => matches(rel, p));
  if (!hit) continue;
  if (ownsIt && !isExact(hit)) continue;
  const reason =
    `${rel} is owned by open plan ${other} (${hit}). Touching another open plan's path is a ` +
    `stop-and-escalate: write it to docs/plans/blocked.md and stop (docs/plans/README.md).`;
  console.log(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: "PreToolUse",
        permissionDecision: "deny",
        permissionDecisionReason: reason,
      },
    }),
  );
  process.exit(0);
}

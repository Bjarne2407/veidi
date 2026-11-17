// PreToolUse (Bash): the deny-list entries a prefix rule can't match
// reliably, because the dangerous part can sit anywhere in the command.
import path from "node:path";

import { git, readHookInput, repoRoot } from "./lib.mjs";

const input = await readHookInput();
const command = input.tool_input?.command ?? "";
const cwd = input.cwd ?? process.cwd();
const root = repoRoot(cwd);

const deny = (reason) => {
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
};

// Each shell segment separately, so `cd x && git push` is still seen.
const segments = command.split(/&&|\|\||;|\|/).map((s) => s.trim());

for (const segment of segments) {
  const isGit = /^git\b/.test(segment);

  if (isGit && /\s--no-verify\b/.test(segment))
    deny("--no-verify is not allowed: fix what the hook reports instead.");
  if (
    isGit &&
    /\bcommit\b/.test(segment) &&
    /\s-[a-zA-Z]*n[a-zA-Z]*\b/.test(segment.replace(/-m\s+("[^"]*"|'[^']*'|\S+)/g, ""))
  ) {
    deny("git commit -n skips the hooks: not allowed.");
  }
  if (isGit && /\bpush\b/.test(segment)) {
    if (/(\s|:|\/)main\b/.test(segment))
      deny("Never push to main. Open a PR; scripts/merge-when-green.sh merges it.");
    // Moving `production` migrates Neon and deploys (decision A16).
    if (/(\s|:|\/)production\b/.test(segment))
      deny("Never push to production. Bjarne releases with scripts/release.sh.");
    const branch = git(["branch", "--show-current"], cwd);
    if (branch === "main" && !/\bpr\/\S+/.test(segment))
      deny("You are on main: never push from main. Work on a pr/NN-slug branch.");
    if (/\s(--force|-f)(\s|$)/.test(segment))
      deny("Use --force-with-lease, and only on your own pr/ branch.");
  }
  if (
    isGit &&
    /\breset\b.*--hard/.test(segment) &&
    git(["branch", "--show-current"], cwd) === "main"
  ) {
    deny("git reset --hard on main is not allowed.");
  }

  // A release is Bjarne's choice (A16): he runs the script in his own shell.
  if (/^((ba|z)?sh\s+)?\S*release\.sh\b/.test(segment))
    deny("scripts/release.sh deploys to production: only Bjarne runs it.");

  // rm -rf only inside this worktree, and never the worktree itself.
  const rm = /^rm\s+(-[a-zA-Z]*[rR][a-zA-Z]*\s+)+(.+)$/.exec(segment);
  if (rm) {
    for (const target of rm[2].split(/\s+/).filter((t) => t && !t.startsWith("-"))) {
      const resolved = path.resolve(cwd, target.replace(/^~(?=\/|$)/, process.env.HOME ?? "~"));
      if (resolved === root || !resolved.startsWith(root + path.sep)) {
        deny(`rm -r outside this worktree (${target}) is not allowed.`);
      }
    }
  }

  // Env files hold secrets: tools load them, agents don't read them.
  if (
    /^(cat|less|more|head|tail|bat|grep|rg|sed|awk|source|\.|cp|base64|xxd|od|strings)\b/.test(
      segment,
    ) &&
    /(^|[\s/"'])\.env(?!\.example)(\.[\w.-]+)?\b/.test(segment)
  ) {
    deny("Reading .env files is not allowed. See .env.example for the keys.");
  }

  // The lockfile changes only through pnpm install/add/remove.
  if (
    /pnpm-lock\.yaml/.test(segment) &&
    /(^|\s)(sed|tee|perl|awk|mv|cp|rm|truncate)\b|>\s*\S*pnpm-lock\.yaml/.test(segment)
  ) {
    deny("pnpm-lock.yaml changes only through pnpm install. Adding dependencies is an escalation.");
  }

  // docs/design is frozen (mockups are references; the spec changes with Bjarne).
  if (
    /docs\/design\//.test(segment) &&
    /(^|\s)(sed\s+-i|tee|mv|cp|rm|truncate|perl\s+-i)\b|>\s*\S*docs\/design\//.test(segment)
  ) {
    deny("docs/design/ is frozen. Design questions go to docs/plans/blocked.md.");
  }
}

// The gate status, merging and the hosted workflow belong to scripts (plan 39).
// These rules also split at newlines (`sha=$(…)` on one line, `gh api` on the
// next) and find `gh`/`curl` anywhere in a segment (`GH_PAGER= gh`, `then gh`).
// They fire on a quoted mention too (a PR body, a grep pattern, a commit
// message). That is deliberate: it fails closed. Such text goes through a file
// (`gh pr create --body-file`, `gh pr edit --body-file`).
// A backslash continuation is joined first, so one call over two lines is one segment.
const lines = command
  .replace(/\\\r?\n/g, " ")
  .split(/&&|\|\||;|\||\n/)
  .map((s) => s.trim());
const some = (test) => lines.some(test);
// `gh <word1> <word2>` with any flags (and their values) around the words:
// `gh -R o/r pr merge`, `gh pr --repo o/r merge`. A flag may take one value.
const flags = String.raw`(?:-\S+\s+(?:(?!-)\S+\s+)?)*`;
const ghSub = (word1, word2) =>
  new RegExp(String.raw`\bgh\s+${flags}${word1}\s+${flags}${word2}\b`);
const ghPrMerge = ghSub("pr", "merge");
const ghWorkflowRun = ghSub("workflow", "run");
const ghRunRerun = ghSub("run", "rerun");
const isApi = (s) => /\b(gh\s+api|curl)\b/.test(s);
// A path token ends at whitespace, a quote, `?` or the end of the segment.
const pathEnds = (s, re) => new RegExp(`(${re})(?=[\\s"'?]|$)`).test(s);
const flagWrite = /\s(-f|-F|--field|--raw-field|--input)\b/;
const curlData = /\s(-d|--data[\w-]*)\b/;
const verbWrite = (s, verbs) => new RegExp(`(-X\\s*|--method[\\s=]+)(${verbs})\\b`, "i").test(s);
const apiWrite = (s, verbs) =>
  flagWrite.test(s) || (/\bcurl\b/.test(s) && curlData.test(s)) || verbWrite(s, verbs);

if (
  some(
    (s) =>
      isApi(s) && (/\/statuses\/\S/.test(s) || (/check-runs/.test(s) && apiWrite(s, "POST|PATCH"))),
  )
) {
  deny("Only scripts/local-gate.sh writes the local-gate status (B10).");
}

if (
  some(
    (s) =>
      ghPrMerge.test(s) ||
      (isApi(s) &&
        (pathEnds(s, "/merges?") ||
          /mergePullRequest|enablePullRequestAutoMerge/.test(s) ||
          (/git\/refs\/heads\/main(?=[\s"'?]|$)/.test(s) && apiWrite(s, "POST|PATCH|PUT|DELETE")))),
  )
) {
  deny("Only scripts/merge-when-green.sh merges a PR (B5).");
}

if (
  git(["branch", "--show-current"], cwd) !== "main" &&
  some(
    (s) =>
      ghWorkflowRun.test(s) ||
      ghRunRerun.test(s) ||
      (isApi(s) && pathEnds(s, "/dispatches|/rerun|/rerun-failed-jobs")),
  )
) {
  deny("Start the hosted workflow only from the main checkout on main (B10).");
}

// Merges run from the main checkout, on any branch (B5). A plan lead works in a
// linked worktree; merging its own PR there would skip the review and the
// orchestrator's one-at-a-time order. A linked worktree has its own git dir
// under the common one; outside a repo both are "" and the rule denies.
const runsMergeScript =
  /^(?:(?:\w+=\S*|then|do|else)\s+)*(?:(?:ba|z)?sh\s+(?:-\S+\s+)*)?\S*merge-when-green\.sh(?=[\s"']|$)/;
const gitDir = git(["rev-parse", "--absolute-git-dir"], cwd);
const inMainCheckout =
  gitDir !== "" && gitDir === git(["rev-parse", "--path-format=absolute", "--git-common-dir"], cwd);
if (!inMainCheckout && some((s) => runsMergeScript.test(s))) {
  deny("Merge from the main checkout, not from a worktree (B5).");
}

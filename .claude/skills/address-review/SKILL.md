---
name: address-review
description: Plan lead fix round for a reviewed PR - fixes every blocking finding from the latest review round, verifies, pushes, and answers on the PR. At most 2 rounds per PR (D9).
argument-hint: "<PR number>"
---

# Address review on #$ARGUMENTS

1. Read the latest round of review comments:
   `gh pr view $ARGUMENTS --comments`. Collect every `[blocking]` finding of
   the newest round. Notes are optional: take the cheap, clearly right ones.
2. If this would be round 3 (two `### Review:` rounds with blocking findings
   already addressed): go ahead only when the latest round has at most 2
   blocking findings, each raised in an earlier round too, and none is a
   product, copy or legal question (E9). Otherwise, and always for round
   4, don't fix: `/escalate` with the open findings.
3. For each blocking finding: hand it to your coder subagent with the
   finding text, the file and line, and the plan's owned paths. A finding
   that asks for something outside the plan (new dependency, contract
   change, product decision) is an escalation, not a fix.
4. Verify like a normal step: the finding's scenario now behaves, plus
   `bash scripts/ci-local.sh` before pushing.
5. Commit per finding or per file (`fix(<scope>): <what>`), push.
6. Comment on the PR: one line per finding, `fixed in <sha>` or why not.
   Remove the label: `gh pr edit $ARGUMENTS --remove-label review:blocking`.
7. `bash scripts/local-gate.sh` on the pushed head; red → fix, commit,
   push, run it again.
8. Reply with exactly one last line: `FIXED: #$ARGUMENTS`.

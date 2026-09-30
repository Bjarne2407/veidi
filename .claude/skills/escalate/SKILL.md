---
name: escalate
description: Stop a Veidi plan on a question it must not decide (product, copy, legal, design, contract change, new dependency, another plan's path, review still blocking after the fix rounds E9 allows) and record it in docs/plans/blocked.md for Bjarne.
argument-hint: "<one-line question>"
---

# Escalate

Never guess on product, copy, legal or design. Never edit a contract, add a
dependency, or touch another open plan's paths. Instead:

1. Find the main checkout: the first line of `git worktree list`.
   Append to `<main checkout>/docs/plans/blocked.md` (not the copy in your
   worktree), newest at the bottom, in exactly this format:
   ```
   ## NN slug · YYYY-MM-DD HH:MM
   Question: <the decision needed, one or two sentences>
   Options: <A: …; B: …; C: …, each with its cost>
   Recommendation: <which and why, one sentence>
   State: plan paused | worked around (how)
   ```
   Question: `$ARGUMENTS`
2. Worked around means you finished everything else in the plan without
   the answer, and the workaround is trivially reversible. Say how.
   Otherwise the plan is paused.
3. Commit and push what is green on your branch (never a red commit), so
   nothing is lost. Never stage `docs/plans/blocked.md`: it lives only in
   the main checkout and is committed by a `pr/docs-*` PR at the end of a
   run (the pre-commit hook refuses it on any other branch).
4. Reply with exactly one last line: `BLOCKED: NN <one-line question>`.

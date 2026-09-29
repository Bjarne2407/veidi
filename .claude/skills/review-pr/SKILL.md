---
name: review-pr
description: Reviews one Veidi PR with four fresh Opus sessions (correctness, security, tests, and design for UI PRs), posts each lens as a PR comment and sets the review:blocking label. Used by the orchestrator; can be run by hand.
disable-model-invocation: true
argument-hint: "<PR number>"
---

# Review PR #$ARGUMENTS

Each lens is a fresh `claude -p` session that sees only the diff and the
plan file (D9). You collect, post and label; you don't judge the code.

1. Gather, in a scratch dir (`d=$(mktemp -d)`):

   ```
   gh pr view $ARGUMENTS --json headRefName,title --jq .headRefName   # pr/NN-slug
   gh pr diff $ARGUMENTS > "$d/pr.diff"
   ```

   Plan file: `docs/plans/<NN>-*.md` from the branch (`C-content.md` for
   `pr/C…`). Lenses: `correctness`, `security`, `tests`, plus `design` when
   the diff touches `src/components/` or any `.tsx` under `src/app/`.

2. Run the lenses in parallel, from the repo root, each in its own session:

   ```
   for lens in correctness security tests [design]; do
     claude -p --model opus --agent "reviewer-$lens" --permission-mode plan \
       --output-format text \
       "Review PR #$ARGUMENTS. Diff: $d/pr.diff. Plan: <plan path>." \
       > "$d/$lens.md" 2> "$d/$lens.err" &
   done; wait
   ```

   A lens that produced no `LENS:` block: run it once more; if it fails
   again, post a note saying the lens could not run (never silently skip).

3. Post each lens as its own PR comment:
   `gh pr comment $ARGUMENTS --body-file "$d/$lens.md"` with a first line
   `### Review: <lens> (round <n>)`. Round = how many review comments of
   that lens already exist, plus one.

4. Label: if any lens has `BLOCKING:` greater than 0,
   `gh pr edit $ARGUMENTS --add-label review:blocking`; otherwise
   `--remove-label review:blocking`.

5. Reply with one line per lens (`correctness: 0 blocking, 2 notes`) and a
   last line `REVIEW: #$ARGUMENTS blocking=<total>`.

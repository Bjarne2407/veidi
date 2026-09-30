---
name: review-pr
description: Reviews one Veidi PR with four fresh Opus sessions (correctness, security, tests, and design for UI PRs), posts each lens as a PR comment and sets the review:blocking label. Used by the orchestrator; can be run by hand.
argument-hint: "<PR number>"
---

# Review PR #$ARGUMENTS

Each lens is a fresh `claude -p` session that sees only the diff, the plan
file, and what's already escalated (D9). You collect, post and label; you
don't judge the code. Run the loops below with `bash`, not zsh.

1. Gather, in a scratch dir (`d=$(mktemp -d)`), from the main checkout:

   ```
   branch=$(gh pr view $ARGUMENTS --json headRefName --jq .headRefName)   # pr/NN-slug
   gh pr diff $ARGUMENTS > "$d/pr.diff"
   ```

   An empty or failed diff (GitHub serves none over 300 files):
   `git fetch -q origin "$branch" && git diff origin/main...FETCH_HEAD > "$d/pr.diff"`.

   Plan file: `docs/plans/<NN>-*.md` from the branch (`C-content.md` for
   `pr/C…`). A PR without a plan file (docs, harness) gets a short
   `$d/plan.md` you write: goal, owned paths, done-when.

   Escalated items: every entry in the main checkout's
   `docs/plans/blocked.md` whose heading starts with the plan's NN, copied
   into `$d/escalated.md` (empty file if none).

   Lenses: `correctness`, `security`, `tests`, plus `design` when the diff
   touches `src/components/` or any `.tsx` under `src/app/`. Screenshots
   for design: `.claude/review-assets/<branch without pr/>/` in the main
   checkout, if it exists.

2. Run the lenses in parallel, from the repo root, each in its own session:

   ```
   shots="$PWD/.claude/review-assets/${branch#pr/}"; export d shots
   bash -c 'for lens in correctness security tests [design]; do
     extra=""; [ "$lens" = design ] && [ -d "$shots" ] && extra=" Screenshots: $shots."
     claude -p --model opus --agent "reviewer-$lens" --permission-mode plan \
       --output-format text \
       "Review PR #$ARGUMENTS. Diff: $d/pr.diff. Plan: <plan path>. Escalated: $d/escalated.md.$extra" \
       > "$d/$lens.md" 2> "$d/$lens.err" &
   done; wait'
   ```

   A lens that produced no `LENS:` block: run it once more; if it fails
   again, post a note saying the lens could not run (never silently skip).

3. Post each lens as its own PR comment:
   `gh pr comment $ARGUMENTS --body-file "$d/$lens.md"` with a first line
   `### Review: <lens> (round <n>)`. Round = how many review comments of
   that lens already exist, plus one
   (`gh pr view $ARGUMENTS --json comments`).

4. Label: if any lens has `BLOCKING:` greater than 0,
   `gh pr edit $ARGUMENTS --add-label review:blocking`; otherwise
   `--remove-label review:blocking`.

5. Reply with one line per lens (`correctness: 0 blocking, 2 notes`) and a
   last line `REVIEW: #$ARGUMENTS blocking=<total>`.

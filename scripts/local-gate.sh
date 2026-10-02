#!/usr/bin/env bash
# The merge gate (decision B10): runs the checks on a pushed, clean commit and
# writes the `local-gate` commit status on it. This script is the only writer
# of that status, and it only ever writes `success`.
# It refuses, before running anything, when the working tree is dirty
# (untracked files count) or when HEAD is not the commit on GitHub: the
# branch's origin ref must exist and equal HEAD, and on main or a detached
# HEAD, HEAD must equal origin/main.
# The change class (scripts/change-class.sh, read from origin/main...HEAD)
# picks the steps. docs: format:check and gitleaks. content and full, and
# always on main or a detached HEAD: install, scripts/ci-local.sh, gitleaks and
# scripts/e2e.sh --forbid-only. The first red step ends the run. After the
# last step the tree, HEAD and the remote ref must be unchanged, or no status
# is written.
# Usage: bash scripts/local-gate.sh   (no arguments)
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

refuse() {
  echo "local-gate not written: $*" >&2
  exit 1
}

[ -z "$(git status --porcelain)" ] || refuse "the working tree is not clean (commit or remove changes and untracked files)."

git fetch --quiet origin
head=$(git rev-parse HEAD)
branch=$(git branch --show-current)
if [ -n "$branch" ] && [ "$branch" != main ]; then
  remote_ref="refs/remotes/origin/$branch"
  log_opts="origin/main..HEAD"
else
  remote_ref="refs/remotes/origin/main"
  log_opts=""
fi
remote=$(git rev-parse --verify --quiet "$remote_ref^{commit}") || refuse "$remote_ref does not exist; push the branch first."
[ "$remote" = "$head" ] || refuse "HEAD ${head:0:7} is not $remote_ref ${remote:0:7}; push or pull until they match."

class=full
if [ -n "$log_opts" ]; then
  class=$(git -c core.quotePath=false diff --no-renames --name-only origin/main...HEAD | bash scripts/change-class.sh)
  [ "$class" = docs ] || class=full
fi

step() {
  echo "── $*"
  "$@" || refuse_red "$*"
}
refuse_red() {
  echo "local-gate not written: step failed: $1" >&2
  exit 1
}
gitleaks_step() {
  echo "── gitleaks"
  if [ -n "$log_opts" ]; then
    gitleaks git --redact --no-banner --log-opts="$log_opts" || leaked
  else
    gitleaks git --redact --no-banner || leaked
  fi
}
leaked() {
  echo "local-gate not written: step failed: gitleaks. The commit is already on GitHub: rotate the secret, removing it from the history is not enough." >&2
  exit 1
}

if [ "$class" = docs ]; then
  step pnpm format:check
  gitleaks_step
else
  step pnpm install --frozen-lockfile
  step bash scripts/ci-local.sh
  gitleaks_step
  step bash scripts/e2e.sh --forbid-only
fi

[ -z "$(git status --porcelain)" ] || refuse "the working tree changed while the steps ran."
git fetch --quiet origin
[ "$(git rev-parse HEAD)" = "$head" ] || refuse "HEAD moved while the steps ran."
now=$(git rev-parse --verify --quiet "$remote_ref^{commit}") || refuse "$remote_ref disappeared while the steps ran."
[ "$now" = "$head" ] || refuse "$remote_ref moved to ${now:0:7} while the steps ran."

description="$class in $((SECONDS / 60))m $((SECONDS % 60))s"
gh api -X POST "repos/{owner}/{repo}/statuses/$head" -f state=success -f context=local-gate -f description="$description" >/dev/null ||
  refuse "gh could not write the status on $head."
echo "local-gate: success on $head ($description)"

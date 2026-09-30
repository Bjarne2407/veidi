#!/usr/bin/env bash
# The only way a PR reaches main (decision B5): the `ci` check is green, no
# other check failed or is pending, and no review lens marked it blocking.
# Stands in for branch protection until the account has GitHub Pro.
set -euo pipefail
pr=${1:?usage: scripts/merge-when-green.sh <pr-number>}

# Right after a push GitHub hasn't registered the new run yet: wait up to
# 3 minutes for the ci check to appear, then for all checks to settle.
for _ in $(seq 1 36); do
  gh pr checks "$pr" --json name --jq '.[].name' 2>/dev/null | grep -qx ci && break
  sleep 5
done
gh pr checks "$pr" --watch --interval 15 >/dev/null 2>&1 || true

checks=$(gh pr checks "$pr" --json name,bucket 2>/dev/null || echo "[]")
ci=$(jq -r '[.[] | select(.name == "ci")][0].bucket // "missing"' <<<"$checks")
others=$(jq -r '[.[] | select(.bucket != "pass" and .bucket != "skipping") | "\(.name)=\(.bucket)"] | join(", ")' <<<"$checks")

if [ "$ci" != "pass" ]; then
  echo "PR #$pr not merged: ci is $ci." >&2
  exit 1
fi
if [ -n "$others" ]; then
  echo "PR #$pr not merged: $others." >&2
  exit 1
fi
if gh pr view "$pr" --json labels --jq '.labels[].name' | grep -qx 'review:blocking'; then
  echo "PR #$pr not merged: review has blocking findings." >&2
  exit 1
fi

gh pr merge "$pr" --squash --delete-branch
echo "PR #$pr merged."

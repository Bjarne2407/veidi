#!/usr/bin/env bash
# The only way a PR reaches main (decision B5): the `ci` check is green, no
# other check failed or is pending, and no review lens marked it blocking.
# Stands in for branch protection until the account has GitHub Pro.
set -euo pipefail
pr=${1:?usage: scripts/merge-when-green.sh <pr-number>}

# Wait for checks to settle; the verdict comes from the JSON below.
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

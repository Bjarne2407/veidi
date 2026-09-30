#!/usr/bin/env bash
# The only way a PR reaches main (decision B5): the `ci` check is green, no
# other check failed or is pending, and no review lens marked it blocking.
# Stands in for branch protection until the account has GitHub Pro.
set -euo pipefail
pr=${1:?usage: scripts/merge-when-green.sh <pr-number>}

# Poll until ci exists and nothing is pending. A queued run can take a while
# to appear; `gh pr checks` exits 8 while checks are pending, so its exit
# code is ignored and only the JSON counts.
deadline=$((SECONDS + 1800))
while :; do
  checks=$(gh pr checks "$pr" --json name,bucket 2>/dev/null) || true
  checks=${checks:-[]}
  ci=$(jq -r '[.[] | select(.name == "ci")][0].bucket // "missing"' <<<"$checks")
  pending=$(jq -r '[.[] | select(.bucket == "pending")] | length' <<<"$checks")
  if [ "$ci" != "missing" ] && [ "$ci" != "pending" ] && [ "$pending" = "0" ]; then break; fi
  if [ "$SECONDS" -ge "$deadline" ]; then break; fi
  sleep 15
done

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

# No --delete-branch: gh 2.101 then also removes the branch's local worktree,
# which cleanup still needs. GitHub deletes the remote branch on merge.
gh pr merge "$pr" --squash
echo "PR #$pr merged."

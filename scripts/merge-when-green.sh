#!/usr/bin/env bash
# The only way a PR reaches main (decision B5). It merges when all of this holds:
# the `local-gate` commit status written by scripts/local-gate.sh is `success` on
# the PR's head commit, the PR title passes commitlint, no other check failed or
# is pending, and no review lens set the `review:blocking` label.
# A missing status means "not proven", so nothing is waited for and nothing is
# polled: run scripts/local-gate.sh in the PR's worktree, then run this again.
# A `docs` run only counts if every file of the PR (renames included) is a docs
# file by scripts/change-class.sh.
set -euo pipefail
pr=${1:?usage: scripts/merge-when-green.sh <pr-number>}

refuse() {
  echo "PR #$pr not merged: $1" >&2
  exit 1
}

view=$(gh pr view "$pr" --json state,headRefOid,title,labels)
state=$(jq -r '.state' <<<"$view")
sha=$(jq -r '.headRefOid' <<<"$view")
title=$(jq -r '.title' <<<"$view")
short=${sha:0:7}
if [ "$state" != "OPEN" ]; then
  refuse "it is $(printf '%s' "$state" | tr '[:upper:]' '[:lower:]')."
fi

statuses=$(gh api "repos/{owner}/{repo}/commits/$sha/statuses?per_page=100")
gate=$(jq -c '[.[] | select(.context == "local-gate")] | sort_by(.id) | last // empty' <<<"$statuses")
if [ -z "$gate" ]; then
  refuse "no local-gate on $short. Run bash scripts/local-gate.sh in its worktree."
fi
gate_state=$(jq -r '.state' <<<"$gate")
if [ "$gate_state" != "success" ]; then
  refuse "local-gate is $gate_state on $short."
fi
gate_class=$(jq -r '.description // ""' <<<"$gate")
case "$gate_class" in
  full*) ;;
  docs*)
    files=$(gh api "repos/{owner}/{repo}/pulls/$pr/files" --paginate | jq -r '.[] | .filename, (.previous_filename // empty)')
    while IFS= read -r path; do
      [ -n "$path" ] || continue
      if [ "$(printf '%s\n' "$path" | bash "$(dirname "$0")/change-class.sh")" != "docs" ]; then
        refuse "local-gate on $short is a docs run, but $path is not a docs file."
      fi
    done <<<"$files"
    ;;
  *) refuse "local-gate on $short names no class." ;;
esac

# `gh pr checks` exits 8 while checks are pending, so its exit code is ignored
# and only the JSON counts. A failed call reads as an empty list, which would
# mean "nothing failed", so the list must hold the local-gate status that was
# just verified on the head; if it does not, the checks could not be read.
checks=$(gh pr checks "$pr" --json name,bucket 2>/dev/null) || true
checks=${checks:-[]}
if ! jq -e 'any(.[]; .name == "local-gate")' <<<"$checks" >/dev/null 2>&1; then
  refuse "the PR's checks could not be read."
fi
others=$(jq -r '[.[] | select(.bucket != "pass" and .bucket != "skipping") | "\(.name)=\(.bucket)"] | join(", ")' <<<"$checks")
if [ -n "$others" ]; then
  refuse "$others."
fi

if ! printf '%s\n' "$title" | pnpm exec commitlint >/dev/null; then
  refuse "the title does not pass commitlint."
fi
if jq -e '[.labels[].name] | index("review:blocking")' <<<"$view" >/dev/null; then
  refuse "review has blocking findings."
fi

# No --delete-branch: gh 2.101 then also removes the branch's local worktree,
# which cleanup still needs. GitHub deletes the remote branch on merge.
if ! gh pr merge "$pr" --squash --match-head-commit "$sha"; then
  refuse "gh pr merge failed."
fi
echo "PR #$pr merged."

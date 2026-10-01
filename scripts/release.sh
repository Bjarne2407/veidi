#!/usr/bin/env bash
# The only way production moves (decision A16): `production` is fast-forwarded
# to a commit of main whose `ci` and `e2e` checks are green. Cloudflare then
# migrates Neon, builds and deploys that commit. Never a merge or a squash, so
# production is always a commit of main.
# Stands in for branch protection until the account has GitHub Pro: agents
# are kept off this script and off the branch by .claude/hooks/bash-guard.mjs.
set -euo pipefail
usage="usage: scripts/release.sh [--yes] [commit on main, default origin/main]"

yes=0
ref=origin/main
for arg in "$@"; do
  case "$arg" in
    --yes) yes=1 ;;
    -*)
      echo "$usage" >&2
      exit 2
      ;;
    *) ref=$arg ;;
  esac
done

git fetch --quiet origin main production
sha=$(git rev-parse --verify --quiet "$ref^{commit}") || {
  echo "Not released: $ref is not a commit." >&2
  exit 1
}
live=$(git rev-parse origin/production)
short=$(git rev-parse --short "$sha")

if [ "$sha" = "$live" ]; then
  echo "Nothing to release: production is already at $short."
  exit 0
fi
if ! git merge-base --is-ancestor "$sha" origin/main; then
  echo "Not released: $short is not on main." >&2
  exit 1
fi
if ! git merge-base --is-ancestor "$live" "$sha"; then
  echo "Not released: $short is behind production, or production has commits main lacks." >&2
  exit 1
fi

# Both jobs of the ci workflow must have passed on this exact commit. A push
# to main cancels the run of the commit before it, so an older commit can be
# without a green run; release the newest green one instead.
checks=$(gh api "repos/{owner}/{repo}/commits/$sha/check-runs?per_page=100" --jq '.check_runs')
for name in ci e2e; do
  result=$(jq -r --arg name "$name" \
    '[.[] | select(.name == $name)] | sort_by(.started_at) | last | .conclusion // .status // "missing"' <<<"$checks")
  if [ "$result" != "success" ]; then
    echo "Not released: $name is $result on $short." >&2
    exit 1
  fi
done
others=$(jq -r '[.[] | select(.name != "ci" and .name != "e2e")
  | select(.conclusion != "success" and .conclusion != "skipped" and .conclusion != "neutral")
  | "\(.name)=\(.conclusion // .status)"] | join(", ")' <<<"$checks")
if [ -n "$others" ]; then
  echo "Not released: $others on $short." >&2
  exit 1
fi

echo "Releasing $short to production:"
git log --oneline "$live..$sha"
if git diff --quiet "$live" "$sha" -- drizzle; then
  echo "No new migrations."
else
  echo "This release changes the database (the build migrates Neon, and that is not rolled back with the Worker):"
  git diff --stat "$live" "$sha" -- drizzle
  echo "Take a Neon snapshot first if a migration is risky (A2)."
fi

if [ "$yes" != 1 ]; then
  read -r -p "Type 'release' to deploy: " answer || answer=""
  if [ "$answer" != "release" ]; then
    echo "Not released."
    exit 1
  fi
fi

# No force: git refuses anything that is not a fast-forward.
git push origin "$sha:refs/heads/production"
echo "production is at $short. Cloudflare builds and deploys it now (Workers & Pages → veidi → Deployments)."

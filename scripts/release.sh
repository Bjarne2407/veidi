#!/usr/bin/env bash
# The only way production moves (decision A16): `production` is fast-forwarded
# to a commit of main whose `ci` and `e2e` checks are green. Cloudflare then
# migrates Neon, builds and deploys that commit. Never a merge or a squash, so
# production is always a commit of main.
# When the commit has no green `ci` and `e2e`, the script starts the hosted
# run (the ci workflow, on demand) for it and waits for the result. Agents
# are still kept off this script and off the branch by
# .claude/hooks/bash-guard.mjs.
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

# The confirmation is typed. Without a terminal on stdin the read would fail
# only after the checks and the wait for the hosted run.
if [ "$yes" != 1 ] && [ ! -t 0 ]; then
  echo "Not released: run this in a real terminal." >&2
  exit 1
fi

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

check_runs() {
  gh api "repos/{owner}/{repo}/commits/$sha/check-runs?per_page=100" --jq '.check_runs'
}
# The newest run of a name is the one with the highest id: a queued run has
# no started_at yet.
newest_field() {
  jq -r --arg name "$1" --arg field "$2" \
    '[.[] | select(.name == $name)] | sort_by(.id) | last | .[$field] // "missing"' <<<"$checks"
}

checks=$(check_runs)
seen='[]'
if [ "$(newest_field ci conclusion)" = success ] && [ "$(newest_field e2e conclusion)" = success ]; then
  :
elif jq -e 'any(.[]; (.name == "ci" or .name == "e2e") and (.status == "queued" or .status == "in_progress"))' \
  <<<"$checks" >/dev/null; then
  echo "A hosted run is already going on $short: waiting for it."
else
  seen=$(jq -c '[.[] | select(.name == "ci" or .name == "e2e") | .id]' <<<"$checks")
  echo "No green ci and e2e on $short: starting the hosted run (about 17 minutes)."
  # `gh workflow run` takes a branch or a tag, not a commit, and main can move
  # between the fetch and the dispatch: the tag pins the commit. It is removed
  # from origin on every exit, but only if this run pushed it.
  pushed=0
  trap 'if [ "$pushed" = 1 ]; then git push --quiet origin ":refs/tags/release-check-$short" || true; fi' EXIT
  git push --quiet origin "$sha:refs/tags/release-check-$short"
  pushed=1
  if ! gh workflow run ci.yml --ref "release-check-$short"; then
    echo "Not released: could not start the hosted run on $short." >&2
    exit 1
  fi
fi

# Done when the newest ci and e2e are both completed and, after a dispatch,
# neither is one that was there before it. Older completed runs never end it.
polls=0
while ! jq -e --argjson seen "$seen" '
    def newest($n): [.[] | select(.name == $n)] | sort_by(.id) | last;
    newest("ci") as $c | newest("e2e") as $e
    | $c != null and $e != null and $c.status == "completed" and $e.status == "completed"
      and ($seen | index($c.id) | not) and ($seen | index($e.id) | not)' <<<"$checks" >/dev/null; do
  if [ "$polls" -ge "${RELEASE_MAX_POLLS:-80}" ]; then
    echo "Not released: the hosted run on $short did not finish in time." >&2
    exit 1
  fi
  sleep "${RELEASE_POLL_SECONDS:-30}"
  checks=$(check_runs)
  polls=$((polls + 1))
done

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

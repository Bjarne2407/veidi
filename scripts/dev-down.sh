#!/usr/bin/env bash
# Stops the shared Postgres container (never `down`, never `-v`: every database stays).
# It serves every worktree, so it refuses while other worktrees exist unless --force.
# Usage: dev-down.sh [--force] [--dry-run]   (--dry-run wins and runs no docker command)
set -euo pipefail

force=0
dry=0
for arg in "$@"; do
  case "$arg" in
    --force) force=1 ;;
    --dry-run) dry=1 ;;
    *)
      printf 'Unknown argument: %s\nUsage: dev-down.sh [--force] [--dry-run]\n' "$arg" >&2
      exit 2
      ;;
  esac
done

cd "$(dirname "$0")/.."

if [ -n "${VEIDI_WORKTREE_PORCELAIN:-}" ]; then
  echo "Reading the worktree list from VEIDI_WORKTREE_PORCELAIN, not from git."
  porcelain=$VEIDI_WORKTREE_PORCELAIN
else
  porcelain=$(git worktree list --porcelain)
fi

# A record starts at a worktree line and ends at a blank line or the end of input.
# The first record is the main checkout; the others count unless git marks them prunable.
records=0
others=0
list=""
path=""
prunable=0
flush() {
  if [ "$records" -gt 1 ] && [ -n "$path" ] && [ "$prunable" -eq 0 ]; then
    others=$((others + 1))
    list="$list$path"$'\n'
  fi
  path=""
  prunable=0
}
while IFS= read -r line || [ -n "$line" ]; do
  case "$line" in
    "worktree "*)
      flush
      records=$((records + 1))
      path=${line#worktree }
      ;;
    prunable*) prunable=1 ;;
    "") flush ;;
  esac
done <<<"$porcelain"
flush

if [ "$records" -eq 0 ]; then
  echo "No main checkout in the worktree list; not touching Docker." >&2
  exit 1
fi

if [ "$others" -gt 0 ] && [ "$force" -eq 0 ] && [ "$dry" -eq 0 ]; then
  {
    echo "Other worktrees exist and share this container:"
    printf '%s' "$list"
    echo "Stopping it breaks them. While worktrees exist, --force is the expected way to stop."
  } >&2
  exit 1
fi

if [ "$dry" -eq 1 ]; then
  if [ "$others" -gt 0 ] && [ "$force" -eq 0 ]; then
    echo "Other worktrees exist (would refuse without --force):"
    printf '%s' "$list"
    exit 1
  fi
  echo "Dry run: would stop the Postgres container (docker compose stop)."
  exit 0
fi

docker compose stop

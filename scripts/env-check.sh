#!/usr/bin/env bash
# Says which variables of .env.example are set in an env file, by name only:
# a value never reaches the output, so this is safe to run in an agent
# session. The two that local dev needs are marked required, and the exit
# code is 1 when one of them is not set. `KEY=` counts as not set, as in
# src/server/env.ts.
# Usage: bash scripts/env-check.sh [env file, default .env.local]
set -euo pipefail
cd "$(dirname "$0")/.."

file=${1:-.env.local}
required=" DATABASE_URL BETTER_AUTH_SECRET "

if [ ! -f "$file" ]; then
  echo "No $file here: run bash scripts/dev-db.sh." >&2
  exit 1
fi

missing=0
echo "$file"
while IFS= read -r name; do
  note=""
  case "$required" in *" $name "*) note=" (required)" ;; esac
  if grep -Eq "^$name=.+" "$file"; then
    echo "set      $name$note"
  else
    echo "not set  $name$note"
    [ -z "$note" ] || missing=1
  fi
done < <(grep -oE '^[A-Z_]+=' .env.example | tr -d '=')

exit "$missing"

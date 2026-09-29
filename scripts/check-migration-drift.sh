#!/usr/bin/env bash
# Fails when src/server/db/schema.ts has changes without a migration in drizzle/.
# Generates into a scratch copy, so drizzle/ itself is never touched.
set -euo pipefail
cd "$(dirname "$0")/.."

# Relative on purpose: drizzle-kit mangles absolute out paths.
scratch=.drizzle-drift
rm -rf "$scratch"
trap 'rm -rf "$scratch"' EXIT
cp -R drizzle "$scratch"

# drizzle-kit exits 0 on some errors, so require one of its two success messages.
output=$(DRIZZLE_OUT="$scratch" pnpm exec drizzle-kit generate --name drift-check 2>&1)
if ! grep -qE "No schema changes|Your SQL migration file" <<<"$output"; then
  echo "$output" >&2
  echo "Drift check could not run drizzle-kit generate." >&2
  exit 1
fi

if ! diff -rq drizzle "$scratch" >/dev/null; then
  echo "Schema drift: src/server/db/schema.ts changed without a migration." >&2
  echo "Run 'pnpm db:generate --name <what-changed>' and commit drizzle/." >&2
  exit 1
fi
echo "No schema drift."

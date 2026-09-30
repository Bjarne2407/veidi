#!/usr/bin/env bash
# One Postgres container for all worktrees, one database per worktree (B7).
# Creates veidi_<worktree>, writes its DATABASE_URL (and a local-only
# BETTER_AUTH_SECRET if missing) into this worktree's .env.local, migrates.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"

worktree=$(basename "$PWD")
if [ "$worktree" = "veidi" ]; then
  db=veidi
else
  db="veidi_$(tr 'A-Z' 'a-z' <<<"$worktree" | tr -c 'a-z0-9\n' '_')"
fi
url="postgres://veidi:veidi@localhost:54329/$db"

docker compose up -d --wait >/dev/null 2>&1

exists=$(docker compose exec -T postgres psql -U veidi -d veidi -tAc "select 1 from pg_database where datname = '$db'")
if [ "$exists" != "1" ]; then
  docker compose exec -T postgres psql -U veidi -d veidi -qc "create database \"$db\"" >/dev/null
  echo "Created database $db."
fi

touch .env.local
set_env() {
  local key=$1 value=$2
  if grep -q "^$key=" .env.local; then
    local rest; rest=$(grep -v "^$key=" .env.local)
    printf '%s\n%s=%s\n' "$rest" "$key" "$value" | sed '/^$/d' >.env.local
  else
    printf '%s=%s\n' "$key" "$value" >>.env.local
  fi
}
set_env DATABASE_URL "$url"
if ! grep -q "^BETTER_AUTH_SECRET=." .env.local; then
  set_env BETTER_AUTH_SECRET "$(openssl rand -base64 32)"
fi

pnpm exec drizzle-kit migrate >/dev/null
echo "DATABASE_URL=$url (migrated)"

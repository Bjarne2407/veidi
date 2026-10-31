#!/usr/bin/env bash
# The first part of the local gate (scripts/local-gate.sh runs it, then
# gitleaks and the e2e suite). It mirrors the hosted ci job
# (.github/workflows/ci.yml), step for step, stopping at the first red one.
# One difference: the hosted job has a separate next build step. Here it is
# left out, because build:worker runs next build itself.
# Leads run it as the fast loop before pushing. The two vitest steps refuse
# focused tests (--allowOnly=false) as the hosted runner does.
# NEXT_PUBLIC_COMMIT is set as the hosted job does, so env-dependent tests
# see the same value.
# After a green build it writes .open-next/build-key, which scripts/e2e.sh uses to skip its own
# build when the tree and the env files are unchanged.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
export NEXT_PUBLIC_COMMIT="${NEXT_PUBLIC_COMMIT:-$(git rev-parse HEAD)}"
export NEXT_TELEMETRY_DISABLED=1

# Names the sources of a build: the commit, NEXT_PUBLIC_COMMIT and the env files OpenNext bundles.
# Prints nothing and fails when the tree has uncommitted changes. The same function is in
# scripts/e2e.sh and scripts/ci-local.sh; the two must stay identical (scripts/e2e.test.ts checks).
build_key() {
  [ -z "$(git status --porcelain)" ] || return 1
  local f sum
  sum=$(
    for f in .env* .dev.vars; do
      if [ -f "$f" ]; then cat "$f"; fi
    done | shasum -a 256
  )
  echo "$(git rev-parse HEAD) ${NEXT_PUBLIC_COMMIT:-} ${sum%% *}"
}

step() {
  echo "── $*"
  "$@"
}
step pnpm format:check
step pnpm lint
step pnpm typecheck
step pnpm exec vitest run --project unit --project ui --coverage --allowOnly=false
step pnpm test:int --allowOnly=false
step pnpm knip
step pnpm run --if-present content:check
step pnpm db:check
step pnpm db:drift
key_before=$(build_key) || key_before=""
step pnpm build:worker
key_after=$(build_key) || key_after=""
if [ -n "$key_before" ] && [ "$key_before" = "$key_after" ]; then
  echo "$key_after" >.open-next/build-key
else
  echo "ci-local: tree or env files changed during the build, no build key written"
fi
echo "ci-local: all green"

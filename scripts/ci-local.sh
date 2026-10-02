#!/usr/bin/env bash
# The CI job's steps (.github/workflows/ci.yml), in order, stopping at the
# first red one. Leads run it before pushing so the first CI run is green.
# NEXT_PUBLIC_COMMIT is set like CI does, so env-dependent tests see CI's value.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
export NEXT_PUBLIC_COMMIT="${NEXT_PUBLIC_COMMIT:-$(git rev-parse HEAD)}"
export NEXT_TELEMETRY_DISABLED=1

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
step pnpm build
step pnpm build:worker
echo "ci-local: all green"

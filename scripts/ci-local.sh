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
step pnpm build:worker
echo "ci-local: all green"

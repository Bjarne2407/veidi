---
paths:
  - "**/*.test.ts"
  - "**/*.test.tsx"
  - "src/test/**"
  - "e2e/**"
---

# Test rules

- Tests sit next to the code (`x.test.ts`) and are named as behaviour:
  "counts a lapse only from review state".
- Unit (`pnpm test`), UI with jsdom (`*.test.tsx`), integration against
  Postgres (`*.int.test.ts`, `pnpm test:int`, `resetDatabase()` per test).
- Every verify line in the plan has a test or shown command output.
- No snapshots, except the golden planner session in plan 09.
- A test must fail when the code is wrong. Never loosen an assertion or a
  lint rule to get green; fix the code or escalate.
- Time and randomness are passed in; no real clock in domain tests.
- `fake-indexeddb` for IndexedDB, mocked `fetch` for Brevo and Neurokõne.
- A test that creates users calls `setSignupMode("public")` (or seeds an
  invite) first: the app is invite-only by default.
- E2E (`e2e/**`, Playwright) runs through `bash scripts/e2e.sh`, which
  takes the machine-wide lock and sets the worktree's port, never through
  `pnpm exec playwright test` directly.
- Env-dependent code reads its env in the test's setup: the hosted run and
  `scripts/ci-local.sh` set `NEXT_PUBLIC_COMMIT`, a plain local run may
  not.

---
paths:
  - "src/app/api/**"
  - "src/server/**"
---

# API and server rules

- Route Handlers only; no Server Actions (A7). Every handler calls
  `requireSession()` or `requireAdmin()` first, unless it is on the public
  allowlist in `eslint.config.mjs`.
- Parse every body with the Zod schema from `src/contracts/api.ts`. Bad input
  → `{ error: "bad_request" }` with 400, via the one error helper (D7).
- A handler only touches the caller's rows: every query filters by the
  session user id. Admin routes check the role on the server, never trust
  the client.
- Server code stays small for the Workers 10 ms CPU budget: session check,
  validation, one statement. Batch inserts are one statement.
- Env only through `src/server/env.ts`. Mail only through `src/server/mail.ts`.
- Log with a reason and handle; never swallow an error (lint checks).
- Integration tests: `*.int.test.ts`, `resetDatabase()` in `beforeEach`,
  cover 401, 400 and the other user's data.

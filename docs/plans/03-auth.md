# 03 auth

Wave 1 · depends on 00 · lane `server` · branch `pr/03-auth` · coder `sonnet`

## Goal

Better Auth with the Drizzle adapter: anonymous guests, email one-time
codes via Brevo, the admin plugin, 90-day rolling sessions. One
`requireSession()` helper every route handler uses.

## Owns

`src/server/auth/**`, `src/server/mail.ts`, `src/app/api/auth/[...all]/route.ts`,
`src/client/auth-client.ts`.

## Read first

- `docs/decisions.md` (Login, Sessions, Email) and Architecture (Login,
  Access control, Admin, Email, Security).
- `src/server/db/schema.ts`, `src/server/env.ts`, `src/contracts/api.ts`.
- Better Auth docs for `anonymous`, `emailOTP`, `admin`; check the
  installed version's API, not memory.

## Steps

1. Auth instance: Drizzle adapter on the existing schema, session 90 days
   with rolling refresh, cookie `Secure`, `HttpOnly`, `SameSite=Lax` →
   verify: integration test creates a session and reads it back.
2. `anonymous` plugin → verify: `POST` sign-in anonymous creates a user
   and a session row.
3. `mail.ts`: one `sendMail({ to, subject, text, html })` over Brevo's HTTP
   API with `fetch`. In test and dev without a key, it logs to the console
   → verify: unit test with `fetch` mocked checks the request body; no
   SMTP, no SDK.
4. `emailOTP` plugin: 6 digits, 10 minutes, 3 attempts per code; sends
   through `mail.ts`; plain English email text → verify: integration test
   requests a code, reads it from the mock, signs in; a 4th wrong attempt
   fails.
5. Rate limits: per email and per IP on code sends, Better Auth's limiter
   with the DB store (Workers have no shared memory) → verify: 6th send
   within the window returns 429.
6. `admin` plugin with `adminUserIds` from env → verify: a test user in the
   list gets role admin.
7. `requireSession(req)` and `requireAdmin(req)` in `src/server/auth/guard.ts`
   return the user or a 401/403 response → verify: tests for no cookie,
   expired session, guest, admin.

## Commits

`feat(server): better auth with drizzle adapter` · `feat(server): guest
sessions` · `feat(server): brevo mail` · `feat(server): email one-time
codes` · `feat(server): rate limits on code sends` · `feat(server): admin
role and route guards`.

## Done when

- All integration tests pass against Docker Postgres.
- The custom lint rule for guarded route handlers recognises
  `requireSession` and `requireAdmin`.

## Out of scope

Invite gate (07), guest linking and account deletion (08), any UI.

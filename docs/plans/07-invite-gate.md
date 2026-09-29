# 07 invite-gate

Wave 2 · depends on 03 · lane `server` · branch `pr/07-invite-gate` · coder `sonnet`

## Goal

Closed beta by default. New users need a valid invite cookie while
`signup_mode` is `invite`; existing users can always log in. Switching to
`public` works without a deploy.

## Owns

`src/server/access.ts`, the `databaseHooks.user.create.before` hook in
`src/server/auth/`, `src/app/invite/[code]/route.ts`,
`src/app/closed/page.tsx`, their tests.

## Read first

- `docs/architecture.md` (Access control) and Milestones (admin item 1).
- `src/server/db/schema.ts` (`app_settings`, `invite`, `user.invite_code`).

## Steps

1. `access.ts`: read `signup_mode`, validate an invite (exists, not
   revoked, uses < max_uses), consume it in the same transaction as the
   user insert → verify: integration tests for each invalid case and for
   two parallel sign-ups on a single-use invite (exactly one wins).
2. `/invite/[code]`: sets an HttpOnly invite cookie (7 days) and redirects
   to `/` → verify: test for a valid and an unknown code.
3. Hook: `user.create.before` rejects in invite mode without a valid
   cookie, stores `invite_code` on the user → verify: tests for guest and
   email sign-up paths both gated.
4. Closed-beta page: "This is a closed beta" plus "Log in", `noindex` →
   verify: component test; copy from `docs/product.md`.

## Commits

`feat(server): signup mode and invite checks` · `feat(server): invite
link cookie` · `feat(server): gate user creation` · `feat(ui): closed beta
page`.

## Done when

The switch between modes is one row in `app_settings` and takes effect on
the next request (test).

## Out of scope

Admin UI for invites (16).

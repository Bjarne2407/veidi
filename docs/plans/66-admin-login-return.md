# 66 admin-login-return

Wave 19 · depends on 65 · lane `app` · branch `pr/66-admin-login-return` · coder `sonnet`

## Goal

Bjarne's decision of 2026-10-31 (blocked.md "review-2026-10-31"): a log-in
that starts at the admin ends at the admin.

Today `src/app/admin/require-admin-page.ts:12` sends a visitor without a
session to `/save?mode=login` and forgets where they came from, and after
the code `src/components/save-progress/save-progress-with-auth.tsx:48`
always runs `router.replace("/")`. So Bjarne logs in on `/admin`, types
the code and lands on the learner home.

The fix: the admin redirect adds `next=admin`; `/save` reads `next` and
maps it through a fixed list of known values to a path (`admin` →
`/admin`); everything else, missing or unknown, keeps `/`. The value is
never used as a URL itself, so `/save` can't be turned into an open
redirect (the 2026-10-31 security review found every redirect today goes
to a fixed path; this keeps it so).

Not part of this plan: other return targets, the learner log-in flow,
copy, a guest session that is linked when the admin logs in on a browser
that still has one (known behaviour, unchanged).

## Owns

- `src/app/admin/require-admin-page.ts` and its tests.
- `src/app/save/page.tsx`, `src/app/save/save-entry.tsx`, and their tests;
  a new `src/app/save/return-path.ts` (the fixed map) with its test.
- `src/components/save-progress/save-progress-with-auth.tsx` and its test
  (a `returnTo` prop, default `/`).
- `e2e/admin.ts` and one new or extended e2e test for the admin log-in.
- Off limits: `src/contracts/**`, `src/server/**`, the rest of
  `src/components/save-progress/**`, everything else.

## Read first

- `src/app/admin/require-admin-page.ts`, `src/server/admin/guard.ts`.
- `src/app/save/page.tsx`, `save-entry.tsx`,
  `src/components/save-progress/save-progress-with-auth.tsx`.
- `e2e/admin.ts`, `e2e/invite-gate.test.ts` (how e2e logs in today).
- `.claude/rules/` for the paths above.

## Steps

1. The map. `returnPath(next: string | string[] | undefined): "/" |
   "/admin"` in `src/app/save/return-path.ts`. → verify: unit tests for
   `admin` → `/admin`, and `undefined`, `""`, `"/admin"`, `"//evil.com"`,
   `"https://evil.com"`, `["admin","x"]`, `"ADMIN"` → `/`.

2. The redirect. `requireAdminPage` redirects to `/save?mode=login&next=admin`.
   → verify: its test asserts the new target; `src/app/admin/*.int.test.ts`
   green with `pnpm test:int`.

3. The return. `/save` passes `returnPath(searchParams.next)` through
   `SaveEntry` to `SaveProgressWithAuth`, whose `onSaved` replaces to it.
   → verify: tests show a log-in with `next=admin` replaces to `/admin`
   and one without replaces to `/`, as today.

4. End to end. An admin with no session opens `/admin/users`, is sent to
   log in, types the code and lands on the admin overview. → verify:
   `bash scripts/e2e.sh` with the new test green.

## Commits

1. `fix(app): admin log-in returns to the admin`
2. `test(test): admin log-in lands on the admin`

## Done when

Every verify above holds, `pnpm typecheck`, `pnpm lint` and `pnpm knip`
are clean, and the head commit carries `local-gate`.

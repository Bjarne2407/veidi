# 28 security-audit

Wave 6 · depends on 16, 25 · lane `server` · branch `pr/28-security-audit` · coder `opus` (fixes), `general-purpose` Opus (research steps, they need web search)

## Goal

Before the deploy (plan 19, Thursday evening) and the friends beta
(Friday), check that Veidi is secure and follows current best practice,
and that what the legal pages promise matches what the code does. Fix the
clear issues; rank the rest for Bjarne. Asked by Bjarne on 2026-10-01:
audit, plus fixes for clear issues, everything else escalated.

## Owns

- `docs/audits/2026-10-01-security.md` (the report).
- Fix trees, with the tests beside them: `src/server/**`,
  `src/app/api/**`, `src/app/admin/**`, `next.config.ts` (security
  headers and CSP only). A test for `next.config.ts` lives in
  `src/server/security-headers.test.ts` (it imports the config's
  `headers()`; vitest only collects `src/**`, `eslint/**` and
  `scripts/**`), and step 3's header output from the preview is the
  second proof.
- `e2e/delete-account.test.ts` (the `rate_limit` and `verification`
  checks only, including requesting a second sign-in code just before
  the delete so a pending code exists; plan 18 is merged): when 28 makes the account delete
  remove the `email-otp:<email>` counter and a pending sign-in code
  (blocked.md "18 e2e · 08:09" and "18 e2e · 08:53"), it tightens those
  assertions to no row naming the email right after the delete.
- Off limits, findings there become notes in the report (and for 19, a
  note in its PR or blocked.md): `wrangler.jsonc`, `open-next.config.*`
  and other hosting files (plan 19, Bjarne's), `src/contracts/**`,
  `src/generated/**`, `package.json`, the lockfile, and the legal pages
  `src/app/privacy/**` and `src/app/impressum/**` (wording is a legal
  question: `/escalate`).
- Any file inside a fix tree that an open plan owns is off limits too.
  "Open" means every row in the main checkout's `docs/plans/status.md`
  whose state is not `merged`, including `waiting` rows; read that
  plan's Owns before each fix and leave a note instead of editing.

## Read first

- `docs/architecture.md`, `docs/legal.md`, `docs/standards.md`,
  `docs/decisions.md` (A-rows, L-rows).
- `src/server/**`, `src/app/api/**`, `next.config.*`, `wrangler.jsonc`, `.env.example`, `src/app/privacy/**`,
  `src/app/impressum/**`.
- `docs/plans/19-hosting.md`, so findings that belong to the deploy go
  there as notes, not code.

## Steps

1. Research (general-purpose, web): current OWASP ASVS 5.0 Level 1 and
   the relevant Level 2 items, OWASP Top 10, Next.js 16 and Better Auth
   security guidance, Cloudflare Workers notes, and German/EU rules that
   apply to a free GDPR app (GDPR Art. 5, 13, 25, 28, 30, 32; TDDDG §25
   for cookies and local storage). A checklist with sources →
   verify: the checklist is in the report with a URL per item.
2. Code and config review against the checklist: auth (email OTP brute
   force and rate limits, session lifetime and cookie flags, admin 12-hour
   rule, anonymous guests, account linking), authorization on every Route
   Handler and admin page, input validation (Zod at every boundary), SQL
   (Drizzle, raw SQL), XSS (`dangerouslySetInnerHTML`, grammar-note HTML),
   CSRF and origin checks, security headers and CSP, secrets and env
   handling, logging of personal data, error messages that leak,
   `pnpm audit` → verify: every checklist item has a result line (ok,
   finding with file:line, or n/a with why).
3. Dynamic checks against the local Workers preview only
   (`pnpm build && pnpm preview`, localhost): headers on every route,
   cookie flags, rate limits by repetition, unauthenticated and
   non-admin calls to every API and admin route, oversized and malformed
   bodies. No scanning of third-party services, no load testing →
   verify: the commands and their outputs are in the report.
4. Legal consistency: the privacy policy and Impressum against the real
   data flows (what is stored, for how long, which processors, what the
   export contains, retention job, cookies and local storage, mail
   tracking setting), and the `docs/legal.md` checklist. Not legal advice;
   what needs a lawyer or a click in a vendor console is listed for
   Bjarne → verify: one line per privacy-policy claim with the code that
   backs it or "mismatch".
5. Fixes: each clear finding (a bug against our own rules or a standard
   best practice, no product, copy or legal choice, no new dependency, no
   contract change, inside paths no open plan owns) is one commit with a
   test that fails without it. Everything else is a ranked entry in the
   report, and anything Bjarne must decide is an `/escalate` →
   verify: `bash scripts/ci-local.sh` green; each fix's test fails on the
   pre-fix code; for the delete leftovers, `pnpm exec playwright test
   e2e/delete-account.test.ts` red on the pre-fix code and green after,
   output shown.

## Done when

- The report ranks findings Critical / High / Medium / Low / Info, each
  with file:line, the scenario, and "fixed in <sha>" or "open: why".
- No Critical or High finding is left open without a blocked.md entry.
- CI green; the four-lens review has no blocking findings.

## Commits

`docs(server): security audit report` · one `fix(<scope>): <what>` per
fixed finding.

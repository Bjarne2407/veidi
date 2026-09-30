# 19 hosting

With Bjarne, Wed 30 Sep or Thu 1 Oct, after he has created the accounts ·
depends on 03, 06 · lane `harness` · branch `pr/19-hosting`

## Goal

The app runs on veidi.app: Cloudflare Workers via OpenNext, Neon Postgres
in Frankfurt, Brevo for the login codes. This is the hosting gate from
`docs/architecture.md`, moved after the overnight run because the accounts don't exist
yet.

## Bjarne first (not agent work)

- [ ] Email provider first (A6 under review: Brevo or Scaleway TEM for
      sending, mailbox.org for the hello@ mailbox; blocked.md 15 legal-review
      email-provider). If Brevo: sign up as early as possible, new accounts can need a
      manual activation, and set transactional log retention to 1 month. Then veidi.app as sender domain, SPF/DKIM/DMARC
      records in Cloudflare DNS, domain verified, API key. Login doesn't
      work before the domain is verified.
- [ ] Cloudflare: Workers enabled on the account that holds veidi.app, the
      GitHub repo connected (Workers Builds).
- [ ] Neon: project in `eu-central-1`, a `main` branch, connection string
      into the Worker's secrets.
- [ ] hello@veidi.app: a mailbox (e.g. mailbox.org) or Cloudflare Email
      Routing, per the email-provider decision. Same address for
      `CONTACT_EMAIL` and `MAIL_FROM` (L10).
- [ ] Worker env (Bjarne enters them): `OPERATOR_NAME`,
      `OPERATOR_ADDRESS`, `CONTACT_EMAIL`, `OPERATOR_EMAIL`. Values from the
      legal review, never committed.
- [ ] Cloudflare: Bot Fight Mode stays off (it sets a cookie, L6).
- [ ] Neon: note how to take a manual snapshot before a risky change (A2).
- [ ] DPAs accepted (Cloudflare, Neon, Brevo), see `docs/legal.md`.
- [ ] Secrets entered by Bjarne himself: Worker secrets in the Cloudflare
      dashboard. Agents never see the values.

## Steps

1. `wrangler.jsonc` and OpenNext config, custom domain veidi.app, static
   assets for pages and `public/audio`, `"observability": {"enabled": true}`
   set explicitly (Workers Logs, 3 days, L9) → verify: `pnpm preview` runs the
   Workers build locally against Docker Postgres.
2. Neon driver: HTTP for single queries, WebSocket pool for transactions
   (guest merge), chosen by env → verify: integration tests pass against a
   Neon branch once.
3. Migrations on deploy (`drizzle-kit migrate` in Workers Builds) → verify:
   a fresh Neon branch gets every table.
4. Workers Builds from GitHub `main` → verify: a merge deploys.
5. Hosting gate on veidi.app → verify: a guest session, an email code
   arriving via Brevo, an event row in Neon, CPU per request well under
   10 ms in the Workers dashboard. Fails on CPU → Workers Paid; OpenNext
   trouble → Railway (no code changes, see `docs/architecture.md` Portability).
6. (Dropped 2026-09-30: no GitHub backup job, see A2. Backups are Neon's
   restore history and manual snapshots.)

## Done when

The hosting gate passed, or its failure has a decision (Paid or Railway)
written into `docs/decisions.md` (A2) and `docs/architecture.md`.

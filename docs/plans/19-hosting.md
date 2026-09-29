# 19 hosting

With Bjarne, Wed 30 Sep or Thu 1 Oct, after he has created the accounts ·
depends on 03, 06 · lane `harness` · branch `pr/19-hosting`

## Goal

The app runs on veidi.app: Cloudflare Workers via OpenNext, Neon Postgres
in Frankfurt, Brevo for the login codes. This is the hosting gate from
`docs/architecture.md`, moved after the overnight run because the accounts don't exist
yet.

## Bjarne first (not agent work)

- [ ] Brevo first: sign up as early as possible, new accounts can need a
      manual activation. Then veidi.app as sender domain, SPF/DKIM/DMARC
      records in Cloudflare DNS, domain verified, API key. Login doesn't
      work before the domain is verified.
- [ ] Cloudflare: Workers enabled on the account that holds veidi.app, the
      GitHub repo connected (Workers Builds).
- [ ] Neon: project in `eu-central-1`, a `main` branch, connection string
      into the Worker's secrets.
- [ ] Cloudflare Email Routing: hello@veidi.app → own inbox.
- [ ] DPAs accepted (Cloudflare, Neon, Brevo), see `docs/legal.md`.
- [ ] Secrets entered by Bjarne himself: Worker secrets in the Cloudflare
      dashboard, the GitHub Actions secret for the backup job. Agents never
      see the values.

## Steps

1. `wrangler.jsonc` and OpenNext config, custom domain veidi.app, static
   assets for pages and `public/audio` → verify: `pnpm preview` runs the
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
6. Daily `pg_dump` in a scheduled GitHub Actions job, encrypted, kept as a
   private artifact → verify: one manual run produces a restorable dump.

## Done when

The hosting gate passed, or its failure has a decision (Paid or Railway)
written into `docs/decisions.md` (A2) and `docs/architecture.md`.

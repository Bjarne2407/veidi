# 42 wrangler-flags

Wave 8 · depends on 39 (merged) · lane `server` · branch `pr/42-wrangler-flags` · coder `sonnet`

This docs PR lands only the plan. The implementation PR on
`pr/42-wrangler-flags` adds two keys and one comment to `wrangler.jsonc`;
its verifies (the config read before and after, the diff, the two dry
runs, the e2e run) go in that PR's body.

## Goal

`workers_dev: false` and `preview_urls: false` stand at the top level of
`wrangler.jsonc`, so that no deploy of this file can open a
`*.workers.dev` host or preview URLs. Decided by Bjarne on 2026-10-02
(blocked.md "orchestrator morning decisions", item 3c; the open review
note from plan 19 in `docs/plans/runs/2026-10-02-night.md`). It lands
before anyone is invited.

Why the top level, when `env.production` has both keys (lines 30 and 31):

- Production is built and deployed with `--env=production` (plan 19,
  step 4: `pnpm exec opennextjs-cloudflare deploy --env=production` in
  Workers Builds). A deploy without `--env`, by mistake or by a tool's default,
  uses the top-level configuration (Cloudflare, "Environments").
- The top level has no `routes`. Cloudflare's configuration page says
  `workers_dev` "defaults to `true` when the configuration has no `route`
  or `routes`", and that `preview_urls`, when no setting exists yet,
  follows `workers_dev`. Both hosts are public.
- `env.production.name` is `veidi`, the same as the top-level `name`. So
  that deploy would go to the production Worker, not to a second one.
- The per-IP limits trust `cf-connecting-ip`, which is only true behind
  Cloudflare's edge for the veidi.app zone (security audit CF-01, R27).

With the keys at the top level such a deploy opens neither host. It is
still wrong: it has no route, no production vars and no Hyperdrive.
Without the vars, `DEPLOY_ENV` falls back to `local`
(`src/server/env.ts`, line 17), so `/dev/kit` and `/dev/screens` would
answer instead of 404 and `env.ts` would not require the production
values. This plan does not make that deploy safe and adds no guard
against it (the decision is the two keys). The PR body names it under
"For Bjarne" as a possible follow-up.

Both keys are listed under "Inheritable keys" on Cloudflare's
configuration page: an environment takes the top-level value unless it
sets its own. So after this plan `env.production` would get `false` from
the top level even without its own two lines. The decision is "at the top
level", so the production lines stay: the block that is deployed keeps
saying what it needs, and a later edit of the top level can't switch them
on in production.

Production's resolved configuration is the same before and after (step 2
proves it), so there is nothing to release for this plan and no deploy
check. The lead never deploys.

Not confirmed from the docs, so the plan does not rest on it: whether a
deploy without `--env` would also detach the custom domain; whether
`wrangler dev` reads either key (the pages on `wrangler dev` do not name
them; a scratch run of `wrangler dev` 4.143.0 with both keys at the top
level printed no line about them on 2026-10-02). Step 4 is the proof for
the local preview.

## Owns

- `wrangler.jsonc` (two new top-level keys, `workers_dev` and
  `preview_urls`, and the comment above them; nothing else in the file).

## Off limits

- Every other line of the config file: the header comment, `name`,
  `main`, `triggers`, the compatibility keys, `assets`, `services` and
  the whole `env.production` block with its comments and its own two
  flags.
- Everything else in the repo, including `package.json`,
  `playwright.config.ts`, `worker.ts`, `scripts/**`, `docs/**` and
  `.github/**`. A change any of them needs is an `/escalate`.
- No new dependency and no committed check script. The checks below are
  commands the lead runs.
- No deploy: never `wrangler deploy`, `wrangler versions upload` or
  `opennextjs-cloudflare deploy` without `--dry-run`, never
  `scripts/release.sh`. `.claude/hooks/bash-guard.mjs` has no rule for
  wrangler, so nothing refuses a deploy that lost its `--dry-run`: the
  lead copies step 3's two commands from this file, character for
  character, and does not retype them. If the guard refuses a dry run,
  `/escalate`.

## Read first

- `wrangler.jsonc`, all 48 lines. The header comment says what the top
  level is for; the comment at lines 27 to 29 explains the two flags.
- `docs/plans/19-hosting.md`, step 4 and "Security audit notes" item 4;
  `docs/audits/2026-10-01-security.md`, search `CF-01` and `R27`.
- `package.json` (`preview`, `build:worker`) and the `webServer` block of
  `playwright.config.ts`: the e2e server is `opennextjs-cloudflare
  preview`, which runs `wrangler dev` on the top-level configuration.
- Cloudflare's current docs. Step 1 checks the plan's statements against
  them:
  - https://developers.cloudflare.com/workers/wrangler/configuration/
    ("Inheritable keys": `workers_dev`, `preview_urls`, and what
    inheritable means)
  - https://developers.cloudflare.com/workers/wrangler/environments/
    (a deploy without `--env`; `CLOUDFLARE_ENV`)
  - https://developers.cloudflare.com/workers/configuration/routing/workers-dev/
    (a deploy switches the host back on when the file does not say
    `workers_dev = false`)
  - https://developers.cloudflare.com/workers/configuration/previews/
    (preview URLs are public; their default follows `workers_dev`)
  - https://developers.cloudflare.com/workers/wrangler/commands/workers/
    (`deploy --dry-run`: "Compile a project without actually deploying
    to live servers")

## Steps

The config check, used in steps 1 and 2. It reads the file with
wrangler's own reader, so it needs no JSONC parser of its own. Both
functions are exports of the installed wrangler 4.143.0; if either is
missing, `/escalate`, do not add a parser.

```sh
node -e '
const { experimental_readRawConfig, unstable_readConfig } = require("wrangler");
const { rawConfig } = experimental_readRawConfig({ config: "wrangler.jsonc" });
const p = rawConfig.env.production;
console.log("file top-level", rawConfig.workers_dev, rawConfig.preview_urls);
console.log("file production", p.workers_dev, p.preview_urls);
for (const env of [undefined, "production"]) {
  const c = unstable_readConfig({ config: "wrangler.jsonc", env });
  console.log("resolved", env ?? "top-level", c.name, c.workers_dev, c.preview_urls, JSON.stringify(c.routes));
}'
```

1. Docs and baseline, before any change. Read the five pages above and
   check four statements: both keys are inheritable; an environment may
   set an inheritable key again (a repeat is an override, not an error);
   `workers_dev` defaults to `true` without `routes`; a deploy without
   `--env` uses the top level. If a page now says otherwise, stop and
   `/escalate` with the quote. Then run the config check on the untouched
   branch → verify: the PR body quotes one sentence per statement with
   its URL, and the check's stdout is exactly these four lines (a
   warning on stderr is quoted in the PR body)

   ```
   file top-level undefined undefined
   file production false false
   resolved top-level veidi undefined undefined undefined
   resolved production veidi false false [{"pattern":"veidi.app","custom_domain":true}]
   ```

2. The two keys. In `wrangler.jsonc`, after the top-level `services`
   line (19) and before `"env"` (20), add `"workers_dev": false,` and
   `"preview_urls": false,` under a comment that says three things: both
   are off for every deploy of this file, also one without `--env
   production`, so no deploy opens a `*.workers.dev` host or preview
   URLs (CF-01, R27); environments inherit both keys; `production`
   repeats them on purpose. For example:

   ```jsonc
   // Off for every deploy of this file, also one without `--env production`:
   // no *.workers.dev host and no preview URLs (security audit CF-01, R27).
   // Environments inherit both keys; `production` repeats them on purpose.
   "workers_dev": false,
   "preview_urls": false,
   ```

   No other line changes → verify: the config check's stdout is exactly
   (stderr as in step 1)

   ```
   file top-level false false
   file production false false
   resolved top-level veidi false false undefined
   resolved production veidi false false [{"pattern":"veidi.app","custom_domain":true}]
   ```

   (the fourth line is the same as in step 1: production is unchanged).
   Before the commit: `git status --short` prints only
   ` M wrangler.jsonc`; `git diff -- wrangler.jsonc | grep -c '^-[^-]'`
   prints `0` (no line removed or rewritten; `grep -c` exits 1 when it
   prints `0`, which is the passing case here); `git diff -- wrangler.jsonc
   | grep '^+[^+]'` prints only the comment lines and the two keys;
   `pnpm exec prettier --check wrangler.jsonc` passes. This step is the
   plan's one commit. Steps 3 and 4 change no file; if one of them is
   red and the cause is not in the added lines, `/escalate`.
3. The deploy path still accepts the file, without deploying. `pnpm
   build:worker` first (the Worker's entry `worker.ts` imports
   `.open-next/`), then these two commands, copied from here:

   ```sh
   CLOUDFLARE_API_TOKEN=dry-run-only pnpm exec wrangler deploy --dry-run --name veidi-dry-run --outdir "$(mktemp -d)"
   CLOUDFLARE_API_TOKEN=dry-run-only pnpm exec wrangler deploy --dry-run --env production --outdir "$(mktemp -d)"
   ```

   A dry run prints the bindings and stops before any upload. It prints
   neither flag, which is why step 2 reads them. The token is not a
   token and `veidi-dry-run` is not the Worker: if `--dry-run` were ever
   lost, the command would fail at Cloudflare's API (`wrangler whoami`
   with this token fails with "Invalid format for Authorization
   header"), and the first one would not name `veidi`. Each writes its
   bundle to a scratch directory outside the repo →
   verify: both exit 0 and their last line is `--dry-run: exiting now.`;
   the first prints the warning "Multiple environments are defined in the
   Wrangler configuration file, but no target environment was specified"
   and a bindings table with only `WORKER_SELF_REFERENCE` and `ASSETS`;
   the second prints no such warning and a table with `HYPERDRIVE`,
   `WORKER_SELF_REFERENCE`, `ASSETS`, `DEPLOY_ENV ("production")`,
   `BETTER_AUTH_URL ("https://veidi.app")` and `CONTACT_EMAIL`; `git
   status --short` is empty afterwards. Both outputs go in the PR body.
4. The local preview still starts with the keys at the top level: `bash
   scripts/e2e.sh`, the full suite → verify: it exits 0 with no failed
   test, the tail of the output in the PR body (a preview that did not
   start fails every test at the web server step); `find
   .wrangler/e2e-server.log -newer wrangler.jsonc` prints the log's path
   (the log was written after step 2's edit, so this run started its own
   preview on the new file; no output means a stale log, which proves
   nothing, and the step is not done); `grep -ci
   'workers_dev\|preview_urls' .wrangler/e2e-server.log` prints `0` (exit
   status 1 is expected with `0`), so the preview said nothing about
   either key. A count above 0 with a green suite is not a failure:
   quote the lines in the PR body under "For Bjarne". The preview reads
   `.dev.vars`: before posting, check that no pasted line carries a value
   from it.

## Done when

- The config check prints the four lines of step 2.
- The implementation diff is `wrangler.jsonc` only, with added lines
  only: the comment and the two keys.
- Both dry runs end with `--dry-run: exiting now.` and the production
  bindings table is the one in step 3.
- The PR body says in one line that nothing was deployed and that
  production's resolved configuration is unchanged, so the change needs
  no release of its own. Under "For Bjarne" it names the possible
  follow-up from the Goal: a deploy without `--env` still runs with
  `DEPLOY_ENV` at `local`; a guard against such a deploy, or a default
  that fails closed, would be a new decision.
- `bash scripts/ci-local.sh` is green.
- The local gate is green on the pushed head (`bash scripts/local-gate.sh`,
  which also runs the full e2e suite through `bash scripts/e2e.sh`; this
  is plan 39's gate, there is no hosted CI run on a PR any more).
- The three-lens review has no blocking findings.

## Commits

`fix(server): workers.dev and preview URLs off at the top level of wrangler.jsonc`

One commit: the change is two keys and a comment. `server` is the lane
and an allowed scope in `commitlint.config.mjs`. The PR title is the
same line.

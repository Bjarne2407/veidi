# Implementation plans

One file per PR and worktree. `docs/product.md` says what Veidi is and
`docs/decisions.md` why; these
files say how it gets built. The orchestrator works through them in
dependency order; a worker reads exactly one of them.

| File | What it is |
|---|---|
| `docs/plans/kickoff.md` | How to start an orchestrator run |
| `docs/standards.md` | Every decided standard; 00 turns it into rules and lint |
| `00`–`73`, `C-content.md` | One plan per PR |
| `docs/plans/blocked.md` | Questions a run couldn't decide, and Bjarne's answers |
| `docs/plans/runs/` | Run logs, handovers, retros and start prompts |

## Issues

GitHub issues are the intake: bugs, ideas, tester feedback. Plans stay the
source of truth for how work gets built. When an issue is picked up it
becomes a plan here, and the PR closes it (`Closes #N`).

Every issue gets one `type:` label (`bug`, `feature`, `chore`, `docs`,
`content`) and, once triaged, one `size:` label:

| Size | Rule |
|---|---|
| `S` | Small, half a day at most |
| `M` | One plan, one PR |
| `L` | Several PRs: make it an epic with sub-issues |

An epic is a plain issue with GitHub sub-issues under it; no label. The
web form covers bugs and features; open
chore, docs and content issues with `gh issue create --label type:<type>`.
Close duplicates and dropped ideas with GitHub's "duplicate" and "not
planned" reasons, not labels.

## Runs

The first two build runs (2026-09-30) merged 00–15, 11b and C1–C7. Their
logs, the handover and the retro are in `docs/plans/runs/`. The last
night run (2026-10-01) built 16–18 and 20–26 plus C8. 19 (hosting) was
done with Bjarne, and the beta started in October.

Later runs built 27–71 between 2026-10-02 and 2026-11-02. Their logs are
in `docs/plans/runs/`, except for 71, which ran on its own. 72 and 73 (December 2026) are the last plans:
the app is shut down at the end of January 2027 and the build is closed.

## Graph

App lane. A PR starts when everything it depends on is merged to `main`.

```mermaid
graph LR
  F[00 foundation] --> P01[01 srs] & P02[02 content-build] & P03[03 auth] & P04[04 ui-kit]
  P01 --> P05[05 progress-reducer]
  P05 --> P09[09 planner-stats]
  P03 --> P06[06 events-api] & P07[07 invite-gate] & P08[08 account-link-delete]
  P06 --> P10[10 event-sync]
  P04 --> P11[11 exercise-screens] & P13[13 home-progress-screens] & P15[15 legal-pwa]
  P03 & P04 --> P12[12 reports]
  P09 & P10 & P11 & P13 --> P14[14 session-wiring]
  P07 & P12 --> P16[16 admin-core]
  P16 --> P17[17 admin-analytics]
  P14 & P08 --> P18[18 e2e]
  P03 & P06 --> P19[19 hosting, with Bjarne]
```

The last night's plans (2026-10-01), on top of everything above being
merged:

```mermaid
graph LR
  P20[20 workers-db] --> P16[16 admin-core] & P25[25 retention] & P18[18 e2e]
  P16 --> P17[17 admin-analytics]
  P21[21 legal-export, then #53]
  P22[22 learning-pace] & P23[23 save-login] --> P24[24 ui-pass]
  P23 --> P18 & P16
  P26[26 small-fixes]
  P18 --> P27[27 ui-follow-ups]
  P16 & P25 --> P28[28 security-audit]
  P29[29 learning-design]
  P18 --> P30[30 loading-hang]
  P28 --> P31[31 deps-and-ignore]
  P28 --> P35[35 no-db-secret]
  P36[36 dev-commands]
  P37[37 postgres-18]
  P28 --> P33[33 legal-wording]
  P28 --> P34[34 client-cleanup]
  P32[32 mail-cap] -. merges after .-> P33
  P19 --> P38[38 post-deploy-check]
  P37 --> P39[39 ci-local-gate] --> P38
  P39 --> P40[40 settings-offline-line]
  P39 --> P41[41 mail-cap-hardening]
  P39 --> P42[42 wrangler-flags]
  P39 --> P43[43 harness-chores]
  P45[45 admin-shell-overview] --> P46[46 admin-people-reports] & P47[47 admin-content-invites]
  P48[48 session-pacing] --> P49[49 petal-and-time]
  P44[44 lesson-intro] & P49 --> P50[50 first-lesson] --> P51[51 lesson-or-review]
  P45 --> P52[52 quiet-e2e]
  P53[53 sound-reliability] -. merges before .-> P54[54 check-under-the-field]
  P51 --> P57[57 unit-tests, after the contract PR] --> P58[58 unit-test-screens with 59 listening-off-and-dont-know, stacked on 57]
  P28 --> P32[32 mail-cap]
  C8[C8 verbatim gaps]
  P29[29 learning-design] --> C9[C9 content refactor]
```

Content lane, runs beside the app lane:

```mermaid
graph LR
  F[00 foundation] --> C1[C1 research] --> C2[C2 sequence] --> C3[C3 curriculum map]
  P02[02 content-build] & C3 --> C4[C4 units 1–4] --> C5[C5 units 5–8] --> C6[C6 units 9–12]
  C4 & C5 & C6 --> C7[C7 validation]
```

Critical path of the first runs: 00 → 01 → 05 → 09 → 14 → 18. For the
last night the order is decided by Bjarne and given in the orchestrator's
start prompt (`docs/plans/runs/2026-10-01-night-prompt.md`). Nothing is
cut: what the night doesn't finish, Bjarne continues in the morning.

| # | Plan | Depends on | Lane |
|---|---|---|---|
| 00 | [foundation](00-foundation.md) | nothing | with Bjarne |
| 01 | [srs](01-srs.md) | 00 | domain |
| 02 | [content-build](02-content-build.md) | 00 | content tooling |
| 03 | [auth](03-auth.md) | 00 | server |
| 04 | [ui-kit](04-ui-kit.md) | 00 | ui |
| 05 | [progress-reducer](05-progress-reducer.md) | 01 | domain |
| 06 | [events-api](06-events-api.md) | 03 | server |
| 07 | [invite-gate](07-invite-gate.md) | 03 | server |
| 08 | [account-link-delete](08-account-link-delete.md) | 03 | server |
| 09 | [planner-stats](09-planner-stats.md) | 05 | domain |
| 10 | [event-sync](10-event-sync.md) | 06 | client |
| 11 | [exercise-screens](11-exercise-screens.md) | 04 | ui |
| 12 | [reports](12-reports.md) | 03, 04 | server + ui |
| 13 | [home-progress-screens](13-home-progress-screens.md) | 04 | ui |
| 14 | [session-wiring](14-session-wiring.md) | 09, 10, 11, 13 | integration |
| 15 | [legal-pwa](15-legal-pwa.md) | 04 | ui |
| 16 | [admin-core](16-admin-core.md) | 07, 12, 20, 23 | server + ui |
| 17 | [admin-analytics](17-admin-analytics.md) | 16 | server + ui |
| 18 | [e2e](18-e2e.md) | 14, 08, 20, 23 | test |
| 19 | [hosting](19-hosting.md) | 03, 06, accounts | with Bjarne |
| 20 | [workers-db](20-workers-db.md) | nothing | server |
| 21 | [legal-export](21-legal-export.md), then #53 | nothing | server |
| 22 | [learning-pace](22-learning-pace.md) | nothing | domain |
| 23 | [save-login](23-save-login.md) | nothing | ui |
| 24 | [ui-pass](24-ui-pass.md) | 22, 23 | ui |
| 25 | [retention](25-retention.md) | 20 | server |
| 26 | [small-fixes](26-small-fixes.md) | nothing | content |
| 27 | [ui-follow-ups](27-ui-follow-ups.md) | 18 | ui |
| 28 | [security-audit](28-security-audit.md) | 16, 25 | server |
| 29 | [learning-design](29-learning-design.md) | nothing (UI part after 27) | domain |
| 30 | [loading-hang](30-loading-hang.md) | 18 | server + client |
| 31 | [deps-and-ignore](31-deps-and-ignore.md) | 28 | server |
| 32 | [mail-cap](32-mail-cap.md) | 28 | server + client |
| 33 | [legal-wording](33-legal-wording.md) | 28 (merges after 32) | legal |
| 34 | [client-cleanup](34-client-cleanup.md) | 28 | client |
| 35 | [no-db-secret](35-no-db-secret.md) | 28 | server |
| 36 | [dev-commands](36-dev-commands.md) | nothing | tooling |
| 37 | [postgres-18](37-postgres-18.md) | every other day-run lead finished (30 to 36, C9); not 19 or 38 | tooling |
| 38 | [post-deploy-check](38-post-deploy-check.md) | 19, first deploy, 39 | tooling |
| 39 | [ci-local-gate](39-ci-local-gate.md) | 37 | tooling |
| 40 | [settings-offline-line](40-settings-offline-line.md) | 39 | ui |
| 41 | [mail-cap-hardening](41-mail-cap-hardening.md) | 39 | server |
| 42 | [wrangler-flags](42-wrangler-flags.md) | 39 | server |
| 43 | [harness-chores](43-harness-chores.md) | 39 | tooling |
| 44 | [lesson-intro](44-lesson-intro.md) | nothing | ui |
| 45 | [admin-shell-overview](45-admin-shell-overview.md) | nothing | server + ui |
| 46 | [admin-people-reports](46-admin-people-reports.md) | 45 | server + ui |
| 47 | [admin-content-invites](47-admin-content-invites.md) | 45 | server + ui |
| 48 | [session-pacing](48-session-pacing.md) | the contract PR (`TILE_CORRECT_TO_TYPING` 1) | domain |
| 49 | [petal-and-time](49-petal-and-time.md) | 48 | domain + ui |
| 50 | [first-lesson](50-first-lesson.md) | 44, 49 | content + ui |
| 51 | [lesson-or-review](51-lesson-or-review.md) | 50 | domain + ui |
| 52 | [quiet-e2e](52-quiet-e2e.md) | 45 | test |
| 53 | [sound-reliability](53-sound-reliability.md) | nothing | client |
| 54 | [check-under-the-field](54-check-under-the-field.md) | nothing (merges after 53 if both are open) | ui |
| 55 | [erasmus-content](55-erasmus-content.md) | nothing; 55a first, then one PR per unit in unit order | content |
| 56 | [page-cache](56-page-cache.md) | 51 (Bjarne, 2026-10-03: after the learner plans; Workers Paid keeps the site up) | server |
| 57 | [unit-tests](57-unit-tests.md) | 51, the contract PR (`test` event, `tests` in progress) | domain |
| 58 | [unit-test-screens](58-unit-test-screens.md), includes 59 | 57 (stacked on its steps 1 to 4, see its Order) | domain + ui |
| 59 | [listening-off-and-dont-know](59-listening-off-and-dont-know.md) | built inside 58 | domain + ui |
| 60 | [summary-not-earned](60-summary-not-earned.md) | 51 (Bjarne, 2026-10-04: by the morning) | ui |
| 61 | [unit-test-follow-ups](61-unit-test-follow-ups.md) | 57, 58 | domain + ui |
| 62 | [content-follow-ups](62-content-follow-ups.md) | 55 | content |
| 63 | [ci-lint-memory](63-ci-lint-memory.md) | nothing (Bjarne, 2026-10-04: the release check failed in eslint) | harness |
| 64 | [whole-phrase-to-graduate](64-whole-phrase-to-graduate.md) | nothing (Bjarne, 2026-10-05: new cards graduate only after the whole phrase) | domain |
| 65 | [deps-bump](65-deps-bump.md) | nothing (Bjarne, 2026-10-31: first, then a release) | server |
| 66 | [admin-login-return](66-admin-login-return.md) | 65 | app |
| 67 | [fast-navigation](67-fast-navigation.md) | 65 | client + ui |
| 68 | [grading-forms](68-grading-forms.md) | 65 | domain |
| 69 | [letters-and-sync-line](69-letters-and-sync-line.md) | 67 | ui |
| 70 | [gate-speed](70-gate-speed.md) | 66, 67, 68, 69 | harness |
| 71 | [home-sheet-closes](71-home-sheet-closes.md) | 67, 69 (Bjarne, 2026-11-01: fix before the release) | client |
| 72 | [slow-button-name](72-slow-button-name.md) | nothing (issue #205, Bjarne, 2026-12-03) | ui |
| 73 | [public-repo](73-public-repo.md) | 72 | harness |
| C1–C9 | [content lane](C-content.md) | 00, 02 (C9: 29) | content |

## Rules for every plan

- Roles (decision B3): the main orchestrator (Opus) runs the graph. Each
  plan gets a plan lead (Opus) in its own worktree, which hands every
  commit-sized step to a coder subagent on the model in the plan header
  (`coder sonnet`, or `coder opus` for 01, 05, 08, 09 and C4–C7).
  Reviewers (Opus) run in fresh sessions and see only the diff and the
  plan.
- A plan lead reads its plan file, `CLAUDE.md` and the files under "Read
  first". Nothing else is required context.
- A plan owns the paths it lists. Touching a path owned by another open
  plan is a stop-and-escalate, not a judgement call.
- Contracts in `src/contracts/` are frozen after 00. A plan that needs a
  contract change stops and writes to `docs/plans/blocked.md`. The orchestrator
  decides, lands the change as its own tiny PR, then resumes.
- No new dependencies. 00 installs everything the graph needs. A missing
  one is an escalation.
- Every step has a verify. A PR is done when every "Done when" line holds,
  its head commit carries the `local-gate` status and the fresh-session
  review has no blocking findings.
- 3 to 8 commits per PR, conventional commits, each commit green on its own.
- Blocked on a product question: write it to `docs/plans/blocked.md` with the
  plan number, the question, the options and a recommendation, then stop.
  Never guess on product, copy, legal or design questions.

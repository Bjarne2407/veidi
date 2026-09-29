# Implementation plans

One file per PR and worktree. `docs/product.md` says what Veidi is and
`docs/decisions.md` why; these
files say how it gets built. The orchestrator works through them in
dependency order; a worker reads exactly one of them.

| File | What it is |
|---|---|
| `docs/plans/kickoff.md` | How to start the foundation session and the overnight run |
| `docs/standards.md` | Every decided standard; 00 turns it into rules and lint |
| `00`–`19`, `C-content.md` | One plan per PR |
| `docs/plans/blocked.md` | Questions the overnight run couldn't decide |

## Schedule

Accounts don't exist yet, so everything is built and tested locally first
and hosting comes after the overnight run. `docs/plans/kickoff.md` says how
each session starts.

**Wed 30 Sep, early (with Bjarne)**
- Foundation, `docs/plans/00-foundation.md`: repo, scaffold, contracts, gates,
  Claude Code harness, dry run → verify: the dry-run PR merges through
  the full loop without Bjarne touching anything.

**Wed 30 Sep (orchestrator, unattended)**
- Plans 01–18 and the content lane C1–C7, 4 workers, critical path
  00 → 01 → 05 → 09 → 14 → 18 first → verify: CI green on `main`,
  `docs/plans/status.md` morning report, open questions in `docs/plans/blocked.md`.

**Wed 30 Sep – Thu 1 Oct (with Bjarne)**
- Review merged PRs and `docs/plans/blocked.md`, restart the orchestrator for what's
  left → verify: nothing blocked without an answer.
- Bjarne creates the accounts (see the to-do above).
- Hosting, `docs/plans/19-hosting.md`: the hosting gate on veidi.app → verify:
  a guest session, an email code via Brevo, events in Neon, CPU per
  request well under 10 ms. Fails → Workers Paid; OpenNext trouble →
  Railway.
- Legal draft reviewed, Impressum values set.
- Round 6 feel on a phone → verify: a 5-minute session plays a rising
  note per right answer, the penguin hides on a wrong one, the flower
  lands in the streak on the summary; with reduced motion nothing flies
  or blinks; pasting veidi.app into a chat shows the preview image.

**Fri 2 Oct**
- Test on 2–3 phones, fix blockers → verify: nobody gets stuck without
  Bjarne explaining; sound plays on an iPhone, also with the silent switch
  on (or we know it doesn't and say so in Settings).
- Share the beta with friends → verify: Neon shows new users, the Workers
  dashboard shows no errors.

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

Content lane, runs beside the app lane:

```mermaid
graph LR
  F[00 foundation] --> C1[C1 research] --> C2[C2 sequence] --> C3[C3 curriculum map]
  P02[02 content-build] & C3 --> C4[C4 units 1–4] --> C5[C5 units 5–8] --> C6[C6 units 9–12]
  C4 & C5 & C6 --> C7[C7 validation]
```

Critical path: 00 → 01 → 05 → 09 → 14 → 18. Keep it moving before
anything else: when one of the 4 slots frees up, the orchestrator picks
the ready PR closest to the critical path, then app before content.

If the night runs short, cut in this order (from `docs/product.md` Risks): 17
admin analytics; inside 04 and 13 the five-tap flower drop, then the
summary flight, then the iPhone install sheet. The living eyes, the kannel
notes and the link preview stay.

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
| 16 | [admin-core](16-admin-core.md) | 07, 12 | server + ui |
| 17 | [admin-analytics](17-admin-analytics.md) | 16 | server + ui |
| 18 | [e2e](18-e2e.md) | 14, 08 | test |
| 19 | [hosting](19-hosting.md) | 03, 06, accounts | with Bjarne |
| C1–C7 | [content lane](C-content.md) | 00, 02 | content |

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
  CI is green and the fresh-session review has no blocking findings.
- 3 to 8 commits per PR, conventional commits, each commit green on its own.
- Blocked on a product question: write it to `docs/plans/blocked.md` with the
  plan number, the question, the options and a recommendation, then stop.
  Never guess on product, copy, legal or design questions.

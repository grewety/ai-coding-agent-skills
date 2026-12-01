---
metadata_version: 1
artifact: design
change: delivery-ops-dataview-and-handover-templates-01m8hyfrzda2za2xyegrezsfb3
---
# Design

## Context

The vault already runs the Dataview lane model described in the brief, while
the distribution retains paired checkpoint guidance. The integrated Orca
adapter already proves explicit selection, runtime identity, request custody
and native monitoring and approval independently. The new wakeups extend its
documentation and test coverage around that existing contract.

## Goals / Non-Goals

- Keep a single portable live state record per brief and a separate private
  observation per Driver.
- Make checkpoint and decision handling deterministic at the CLI boundary.
- Keep adopter-specific scripts, local configuration and hosted state outside
  the distributed packages. Preserve current delivery policy and all existing
  authority checks.

## Decisions

### Directory membership drives the dashboards

Copy the behavior of the reference vault into synthetic templates and
document the adopter-owned `node scripts/wiki.mjs` contracts. Mutations
are `brief-new` (mint and create), `brief-move` (stable ID and lane),
`brief-ship` (verify the closeout then move and stamp), and `log-new`
(monthly activity note). Readbacks are `view`, capped `recap`, live
`reconcile` and read-only `doctor`. The latter checks local configuration
and tool availability. Document `wiki-check --strict` for identity,
uniqueness, valid lane placement, metadata, links, Dataview boards and
private content. Use a single authorized writer for a brief. Treat any
reconcile drift as pending until resolved and read back.

Use the static dashboards and a terminal view for the same underlying
brief files. Maintaining a second Markdown checkpoint or shipping ledger
would reintroduce partial-update and duplicate-state failures.

### Keep transport separate from governance

Ship `release-train-supervisor/scripts/handover-write.mjs` as pure Node 22
ESM within 65,536 bytes. The write command takes a designated absolute
`--records-dir` root and exact `--change-id`. It validates bounded JSON and
uses the canonical root from `fs.realpathSync` to validate the existing
private per-change directory and target. Reject traversal, symlinks,
wrong file types and inconsistent identity. Publish a private exclusive
sibling temporary file with a `.tmp` suffix and rename it only after
the entire record validates. Failed writes preserve the last good record.

Use schema version 1 and the fields named in the supervision spec. Write
`working`, `blocked`, `ready` or `completed`. Accept the existing
`done` spelling as a terminal observation during transition. Normalize
terminal blockers to null. The `shipped` stage needs both `pages_parity`
and `local_sync` to pass. Freeze-ready observations carry `planCommit`
and `planDigest`. Publication and finish observations bind the exact
candidate when available. Derive freshness from a valid UTC timestamp
and the active check interval. Keep these records outside Git.

Use `--read-decision` to emit a deterministic status and validated data.
Allow only known actions and typed fields. Verify matching change, stage,
time and exact plan or candidate identity as applicable before forwarding
the decision to the established verified approval or grant route. A
missing, malformed, stale or mismatched decision leaves the Driver at its
current stop. Keep the relay to one line, under 900 characters, and at most
650 characters when it includes Codex Auto-review grants. Keep the
existing delivery route responsible for authority. Inline mutations and
long pasted commands are unsuitable for reliable relay and custody.

### Native wakeups supplement the fallback timer

Keep the 180–360 second timer path and use a qualified Herdr agent prompt
and bounded wait, or a qualified Orca mailbox or terminal wait after
`--wait-submit`, for faster observation. Each event checks the same
Driver's handover first with pane fallback. API acknowledgments, idle
heuristics and mailbox text cannot satisfy native approval or prove a
settled request. Keep the Orca executable resolver, scope and security
checks from #118.

Optional `--report-herdr` runs only under `HERDR_ENV=1` with a pane ID
matching `^w\d+:p[A-Za-z0-9_-]+$`. Call `herdr agent get` using
`execFileSync` with an argument array and bounded execution. Use
`pane report-agent --source openspec-delivery` only with verified
plain-terminal ownership, or `pane report-metadata` for a native owner.
Uncertain ownership leaves native state untouched. Reporting follows
durable publication, so a report failure leaves the valid checkpoint
available. Use fixed command names and argument arrays without shell
evaluation, especially for values derived from records.

## Risks / Trade-offs

- A stale observation can look complete → Require age, identity and live
  Git/GitHub reconciliation before governance. Keep pane fallback.
- Existing consumers may rely on old links → Preserve operator data, document
  non-destructive migration and exercise replays with isolated fixtures.
- Package and documentation drift → Update the affected versions together and
  verify complete ZIP, endpoint, installation and documentation inventories.
- Concurrent platform changes may touch coupled tests → Verify the exact
  candidate and reconcile overlaps with #126 without importing its scope.

## Migration Plan

Publish matching templates, documentation and packages together after the
normal protected workflow. For an existing vault, verify reciprocal pointers,
map each existing brief to its stable lane and preserve the original history
until the operator confirms the migrated view. A vault can keep using a
qualified pane adapter while private record publication is unavailable.
Preserve the current shipped history and source artifacts during any rollback.

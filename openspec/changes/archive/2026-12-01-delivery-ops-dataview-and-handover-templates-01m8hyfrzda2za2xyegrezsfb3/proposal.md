---
metadata_version: 1
artifact: proposal
change: delivery-ops-dataview-and-handover-templates-01m8hyfrzda2za2xyegrezsfb3
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/127
---
# Align delivery operations with Dataview lanes and Driver handovers

## Why

The distributed vault templates duplicate live state across Markdown files, and
Drivers and Supervisors rely on terminal observations for routine checkpoints.
Per-brief state and an atomic handover give the Supervisor a recoverable view
while preserving live reconciliation and pane fallback.

## What Changes

- **BREAKING for vault template consumers:** New scaffolds use directory lanes
  and per-brief frontmatter. Dataview boards derive their views from those files.
  Existing vaults keep their content and require an operator-authorized migration.
- Package a deterministic Node 22 handover writer and decision reader. Document
  Driver checkpoint emission and short decision relay in the operator workflow.
- Document capability-gated Herdr and Orca wakeups over the bounded timeout
  fallback. Preserve the integrated Orca adapter's interfaces and controls.
- Synchronize package versions, installation and operations guidance, and the
  tests that prove template behavior and complete distribution.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-supervision` owns verified checkpoints, safe handover reads
  and optional native wakeups.
- `delivery-wiki` owns portable Dataview lanes, brief state, authoring guidance
  and evidence-bound shipping.

## Impact

Implementation scope is limited to the two packages under
`skills/delivery-operations/`, their category contract, and
`skills/software-development/openspec-delivery/{SKILL.md,references/operator-workflow.md}`
and its category contract. Distribution and documentation scope includes
`.claude-plugin/marketplace.json`, `README.md`, `AGENTS.md`, and
`docs/{delivery-operations,openspec-installation,claude-installation,claude-reviewer,worker-runtime,openspec-workflow}.md`.
Test scope is `tests/{delivery-operations,orca-environment-support,operator-workflow,documentation,publishing,local-profile-installation,native-installation,claude-packaging,well-known-skills}.test.mjs`.
Spec scope is limited to the two named capabilities and their corresponding
delta paths. The `openspec-integration` spec and #126's platform work are
excluded. Reconcile concurrent edits before integrating either change.

Keep the packages portable and the vault scripts adopter-owned. Preserve
reciprocal private pointers, native OpenSpec task authority, existing
review and finish verification, complete package discovery, and the current
optional bundle boundaries. Hosted state, edits to the reference vault,
installed-profile changes and changes to the OpenSpec core workflow are excluded.

The current grant covers planning, bounded charter review and one local
plan-only commit. Local implementation requires independently verified frozen
plan approval and a bounded local grant. Protected publication, integration,
release and profile sync require their own applicable authority.

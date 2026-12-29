---
metadata_version: 1
artifact: proposal
change: rebalance-windows-runner-test-shards-01mazrtpbr3sdn2zwye87d58z8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1188
---

## Why

The supplied run 52442292922 reports Windows shards ranging from 199–255 seconds for six shards to 904 seconds for the preclaim shard, while both macOS shards finished near 270 seconds. Concentrated Supervisor fixtures make the Windows critical path substantially longer than the other jobs.

## What Changes

- Redistribute heavy Supervisor runner, preclaim, lifecycle and boundary cases among the existing seven Supervisor suites, preserving every case and isolated fixture.
- Recalibrate native weights, fixture worker estimates and scheduling constraints using available timing evidence; preserve inventory, coverage and historical replay integrity.
- Verify the deterministic layouts and local gates. Aim for approximately 360 seconds per Blacksmith Windows shard; this is a target, not a measured guarantee. Credit improvement only with comparable native runner evidence.

## Capabilities

No new or modified capabilities: this is test scheduling and calibration without a requirement change. `skip_specs: true` selects Task-Guided execution.

## Impact

The exact prospective `scope_paths`, including these planning artifacts, are:

- `openspec/changes/rebalance-windows-runner-test-shards-01mazrtpbr3sdn2zwye87d58z8/.openspec.yaml`
- `openspec/changes/rebalance-windows-runner-test-shards-01mazrtpbr3sdn2zwye87d58z8/proposal.md`
- `openspec/changes/rebalance-windows-runner-test-shards-01mazrtpbr3sdn2zwye87d58z8/design.md`
- `openspec/changes/rebalance-windows-runner-test-shards-01mazrtpbr3sdn2zwye87d58z8/tasks.md`
- `scripts/shard-weights.json`
- `scripts/test-shard.mjs`
- `tests/test-shard.test.mjs`
- `tests/test-shards.mjs`
- `tests/fixture-durations.json`
- `tests/fixture-shards.json`
- `tests/delivery-operations-wave-train.mjs`
- `tests/delivery-operations-supervisor-runner.test.mjs`
- `tests/delivery-operations-supervisor-runner-preclaim.test.mjs`
- `tests/delivery-operations-supervisor-runner-boundary.test.mjs`
- `tests/delivery-operations-supervisor-lifecycle.test.mjs`
- `tests/delivery-operations-supervisor.test.mjs`
- `tests/delivery-operations-supervisor-evaluation.test.mjs`
- `tests/delivery-operations-supervisor-runner-recovery.test.mjs`

Only necessary paths within this list should change; a different or additional path requires scope revision before execution. No workflow matrix, public API, package, version, current spec, or documentation change is intended. Preserve Windows hosted and macOS coverage, replay evidence, security cases and the aggregate CI check. Keep the exact 12 delivery-operations test files and their Windows anchors. `tests/workflow-hardening.test.mjs`, `scripts/fixture-duration-parity.mjs`, and `tests/check-candidate.test.mjs` stay unchanged: the existing 12-file contract remains intact; inspect them during implementation and revise scope first if an edit proves necessary. Leave the `testWaveTrain` assertion `assert.equal(recorded?.skill_version, "1.42.0")` untouched, retaining `1.42.1` if the parallel change merges first. The current grant authorizes uncommitted planning only; implementation, external runs, commits and publication require their respective authority.

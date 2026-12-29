---
metadata_version: 1
artifact: proposal
change: rebalance-win-shard-1-pipeline-policy-01mb08tmb0bqpsgga209235vks
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1196
---

# Rebalance Windows pipeline policy tests

## Why

PR #1194 run 52464123191 reported Blacksmith Windows shard 1/12 at 786 seconds, with the Supervisor runner file span at 759,920 ms and 513,324 ms (513,323.601 ms unrounded) inside its nested pipeline policy test. The next slowest shard took 504 seconds; restore balance toward the approximately 492–504 second range without losing coverage or degrading the other native layouts.

## What Changes

- Register independent policy fixture groups and distribute them within the existing Supervisor suites, preserving all cases and isolated state.
- Recalibrate fixture estimates and Windows 12-shard companion placement with explicit provenance and deterministic regression checks; retain historical replays and other platform constraints.
- Require comparable native CI evidence before claiming any performance improvement. Modeled numbers are estimates, not measured job times.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This scheduling and fixture refactor retains the current native-test-scheduling requirements, including all twelve delivery-operations suites; `skip_specs: true` applies. If implementation requires changing a requirement, stop and revise the plan and spec before proceeding.

## Impact

Prospective exact `scope_paths` (including planning artifacts):

- `openspec/changes/rebalance-win-shard-1-pipeline-policy-01mb08tmb0bqpsgga209235vks/.openspec.yaml`
- `openspec/changes/rebalance-win-shard-1-pipeline-policy-01mb08tmb0bqpsgga209235vks/proposal.md`
- `openspec/changes/rebalance-win-shard-1-pipeline-policy-01mb08tmb0bqpsgga209235vks/design.md`
- `openspec/changes/rebalance-win-shard-1-pipeline-policy-01mb08tmb0bqpsgga209235vks/tasks.md`
- `scripts/shard-weights.json`
- `scripts/test-shard.mjs`
- `tests/test-shard.test.mjs`
- `tests/fixture-durations.json`
- `tests/fixture-shards.json`
- `tests/delivery-operations-pipeline-policy.mjs`
- `tests/delivery-operations-supervisor-runner.test.mjs`
- `tests/delivery-operations-supervisor.test.mjs`
- `tests/delivery-operations-supervisor-runner-boundary.test.mjs`
- `tests/delivery-operations-supervisor-runner-preclaim.test.mjs`
- `tests/delivery-operations-supervisor-runner-recovery.test.mjs`
- `tests/delivery-operations-supervisor-lifecycle.test.mjs`
- `tests/delivery-operations-supervisor-evaluation.test.mjs`

Only necessary files in this prospective list need change. No new dependencies, suite files, CI matrix changes, or production behavior changes are intended. Planning is uncommitted and does not authorize implementation, external CI, commits, publication, or closure; these require their applicable separate approvals and grants. Standing ceilings are 120 minutes, unlimited budget mode and 12 reviews, subject to tighter applicable limits.

## Review charter

```json
{"charter":{"clauses":["Preserve every case and isolated fixture","Deterministic platform calibration and historical replay","Comparable native timing evidence"],"boundaries":["Twelve delivery-operations files and anchors remain intact","Planning only until separately authorized"],"tasks":["1.1","1.2","1.3","2.1"],"gates":["Affected suites","Documentation","Build","Strict OpenSpec","Issue metadata","Candidate"]}}
```

---
metadata_version: 1
artifact: proposal
change: reconcile-native-test-scheduling-drift-and-shard-timings-01mb0rh5gds21d8r5mpx2zree2
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1210
---

## Why

The native scheduling spec says overrides cannot alter job order or duration estimates, but effective concurrency caps each split suite's workers and can change their estimated durations and order. The post-#1206 Windows timing evidence also shows uneven 12-shard completion, from roughly 258 seconds to 564 seconds, with several Supervisor suites dominating their shards.

## What Changes

- Align the native scheduling requirements with actual sharded override behavior while retaining serial and unsplit behavior, CI shard counts, total file estimates and isolation.
- Recalibrate fixture durations and worker estimates using the supplied Windows timings, and adjust in-scope scheduling and tests as justified by evidence. Target an approximately 543-second projected peak under the design's optimistic overlap model, retaining 420–440s only as an unverified aspiration requiring comparable native measurement.
- Preserve full fixture inventory, behavioral and security coverage, aggregate coverage, historical timing evidence and deterministic scheduling. Do not claim a performance improvement without same-runner evidence.

## Capabilities

### Modified Capabilities

- `native-test-scheduling`: specify how an override affects sharded worker layout, job estimates and ordering while preserving the existing boundaries.

## Impact and scope_paths

Prospective exact scope:

- `openspec/specs/native-test-scheduling/spec.md` (delta promotion only)
- `scripts/shard-weights.json`
- `scripts/test-shard.mjs`
- `tests/delivery-operations-supervisor.test.mjs`
- `tests/fixture-durations.json`
- `tests/fixture-shards.json`
- `tests/test-shards.mjs`
- `tests/test-shard.test.mjs`
- `openspec/changes/reconcile-native-test-scheduling-drift-and-shard-timings-01mb0rh5gds21d8r5mpx2zree2/**`

Keep the trusted Blacksmith Windows/macOS/Ubuntu matrix at 12/2/1 and the hosted fallback matrix unchanged. Preserve fixture isolation and duration parity. No changes to skills, README, CHANGELOG or archived changes are authorized. Changes outside these paths require a scope decision. Phase 1 authorizes uncommitted planning only; implementation, external runs, commits and publication require separate authority.

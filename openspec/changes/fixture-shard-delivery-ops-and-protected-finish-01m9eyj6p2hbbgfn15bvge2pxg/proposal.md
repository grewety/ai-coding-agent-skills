---
metadata_version: 1
artifact: proposal
change: fixture-shard-delivery-ops-and-protected-finish-01m9eyj6p2hbbgfn15bvge2pxg
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/489
---

## Why

The delivery operations suite has grown beyond its measured fixture inventory.
Protected finish still uses older Linux fixture estimates. Both profiles can
concentrate expensive Windows fixtures on the same worker.

## What Changes

- Schedule delivery operations and protected finish on up to four workers
  using measured per-fixture durations, with a two-worker cap on low-CPU Linux.
- Require complete duration records, unique registrations and exact greedy
  placement totals for both suites. Preserve standalone coverage and guards.
- Record comparable Windows timings for standalone and sharded execution.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` updates fixture capacity and measurement requirements.

## Impact

The change covers the scoped test runner, fixture timing data, scheduling
assertions and this OpenSpec package. Native CI job weights and workflow
definitions are outside scope. The Driver is authorized to verify and commit
the candidate locally under the Wave 57 phase brief.

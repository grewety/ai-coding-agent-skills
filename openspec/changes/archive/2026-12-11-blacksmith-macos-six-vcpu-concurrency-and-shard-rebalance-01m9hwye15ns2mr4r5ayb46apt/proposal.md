---
metadata_version: 1
artifact: proposal
change: blacksmith-macos-six-vcpu-concurrency-and-shard-rebalance-01m9hwye15ns2mr4r5ayb46apt
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/581
---

## Why

Blacksmith macOS shard 2/2 finished 58 seconds after shard 1/2 on Wave 73
PR #579 (run `48727883219`) and 44 seconds after it on main (run
`48728438459`). The sharded native fixture runner used up to four of the six
available CPUs, and the two-shard layout forced six expensive suites together.

## What Changes

- Allow six concurrent fixture processes on sharded macOS runs when the host
  reports at least six available CPUs. Retry native fixture teardown on
  transient directory removal failures.
- Distribute macOS hotspots across the two Blacksmith jobs and verify each
  shard's modeled sum and peak across median weights and all five recorded runs.
- Pin the hosted six-shard Windows replay ceilings in the tests.

## Capabilities

The `native-test-scheduling` delta records the sharded macOS concurrency
bound and the Blacksmith two-shard placement and replay limits.

## Scope

Preserve the 75-file inventory, other native layouts, serial and unsharded
limits, and existing explicit override semantics. The Driver owns one verified
local commit. The Supervisor owns independent review and publication.

---
metadata_version: 1
artifact: proposal
change: check-candidate-root-resolution-and-win3-shard-rebalance-01m9awc3m0j8fntdev6fa2qnp8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/350
---

## Why

The candidate gate can audit the wrong directory when the Supervisor runs it from an external vault. Wave 26 hosted timings also identified Windows shard 3/6 as the remaining Windows tail above five minutes.

## What Changes

- Default the candidate gate to the script's checkout and validate explicit Git worktree roots.
- Recalibrate the three Windows tail suites from Wave 26 timings and schedule them on separate shards.
- Document the fast linked-worktree Driver gates, restore explicit fail-closed language, and restore the omitted changelog version history.

## Capabilities

### Modified Capabilities

- `openspec-integration`
- `native-test-scheduling`

## Impact

The local candidate and scheduler scripts, their targeted tests, contributor guidance and release history change. The archive CLI, CI matrix and skill packages retain their existing behavior and versions. The Driver is authorized to verify and commit locally. The Supervisor owns independent review and publication.

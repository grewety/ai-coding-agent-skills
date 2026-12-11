---
metadata_version: 1
artifact: proposal
change: test-shard-win32-shard4-final-rebalance-and-comment-surface-cleanup-01m9j9emy9wknc3j2rtj1bdc0j
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/624
---

## Why

After the Wave 79 rebalance, Blacksmith Windows shard 4 still took 146–162 s.
On the second run, shards 1, 2 and 5 finished in 105, 109 and 124 s.
Redistribute subprocess-heavy suites to these shards and strengthen the
regression checks for the two former tails.

## What Changes

- Rebalance the six-shard Windows seed layout under the existing hotspot and
  replay constraints.
- Check shard 4 and 6 against the layout mean and median, absolute caps, and
  the existing comparison with the other four shards.
- Exercise seed rejection through the public partitioner and make the
  Windows-specific implementation private.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` updates the Blacksmith Windows balance contract.

## Impact

The scoped scheduler and tests retain all 75 files and the existing ordered
assignments for Windows with eight shards and macOS with two or four shards.

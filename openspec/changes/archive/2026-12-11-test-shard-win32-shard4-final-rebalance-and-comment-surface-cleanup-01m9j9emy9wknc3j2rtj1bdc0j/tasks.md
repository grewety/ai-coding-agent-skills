---
metadata_version: 1
artifact: tasks
change: test-shard-win32-shard4-final-rebalance-and-comment-surface-cleanup-01m9j9emy9wknc3j2rtj1bdc0j
---

## 1. Rebalance six-shard Blacksmith Windows scheduling

- [x] 1.1 Redistribute subprocess-heavy work from shard 4 to shards 1, 2 and 5, document the seeds, and use the public partitioning path to verify seed rejection.
- [x] 1.2 Verify the tail caps, existing layout and replay invariants, strict OpenSpec validation, metadata, build, and candidate size and parity gates.

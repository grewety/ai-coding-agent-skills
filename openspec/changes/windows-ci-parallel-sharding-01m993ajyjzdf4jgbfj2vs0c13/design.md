---
metadata_version: 1
artifact: design
change: windows-ci-parallel-sharding-01m993ajyjzdf4jgbfj2vs0c13
---

## Context

Native scheduling already distributes large suites across isolated fixture
processes within a single runner. Job-level sharding gives each runner a
disjoint set of whole test files while preserving that internal scheduling.

## Decisions

- Discover the same inventory as `npm test`. Assign the longest estimated
  suite to the least-loaded shard until all files are assigned. Break ties by
  filename and shard index. Use existing Windows estimates where available,
  summed recorded fixture shard durations for large suites, and known test
  title durations with a positive fallback for other files.
- Treat the largest indivisible suite as a lower bound for load balancing.
  Windows' estimate for `review-incremental.test.mjs` exceeds one third of the
  total, so it gets a dedicated runner and the remaining work is spread across
  the other two runners.
- Pass the selected filenames to the existing runner, preserving isolated
  fixture state, platform-specific guards and concurrency bounds. Keep Ubuntu
  on the original full invocation. Build on every native job and let the
  existing aggregate check require success of the native matrix.

## Verification

Check exact and deterministic partition coverage and duration balance across
one to four shards. Check the CI matrix, action settings and aggregate behavior
offline. The estimates guide partitioning. The wall-time target requires
comparable baseline and candidate hosted runs with the five slowest suites.

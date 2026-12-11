---
metadata_version: 1
artifact: design
change: macos-timings-ci-spec-parity-and-active-run-fixture-01m9h331q13jcn49cangthx3xq
---

## Context

The native workflow runs the full inventory in one Ubuntu job and one macOS
job, and uses eight Windows shards. Explicit shards already request timing
output. The runner also accepts `TEST_SHARD_TIMINGS=1` for full runs.

## Decisions

- Set `TEST_SHARD_TIMINGS` in the native job environment with a condition on
  the matrix OS. It evaluates to `1` on macOS and an empty value elsewhere.
  The existing unsharded and sharded commands stay in place.
- Retain the full modified requirements in the deltas. OpenSpec 2.3.0
  requires existing scenario titles in modified requirements, so replace
  the matrix requirement under a new heading and preserve its text and all
  of its scenario bodies. Only the two macOS replay titles change within
  that requirement.
- Use the fixture's `workflow` option so an active workflow and its active
  job are present in both precedence regressions. Real CI failure and review
  thread results should still take precedence over running checks.

## Verification

Run the four affected test suites, strict OpenSpec validation, issue metadata
validation, the distribution build, and the candidate gate against
`origin/main`. The candidate gate must pass without failures, warnings, or
headroom alerts.

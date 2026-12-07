---
metadata_version: 1
artifact: proposal
change: windows-ci-parallel-sharding-01m993ajyjzdf4jgbfj2vs0c13
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/277
---

## Why

The Windows verification job takes about 25 minutes. Running independent sets
of suites on three Windows runners targets a 10–12 minute wall time. Two macOS
runners can also shorten the native macOS check.

## What Changes

- Partition the complete test inventory by estimated duration and run each
  selected set with the existing isolated fixture scheduler.
- Run one Ubuntu job, two macOS jobs and three Windows jobs. Keep the
  documentation fast path, required `verify` check, existing action pins and
  distribution build on every native runner.
- Verify the exact matrix, complete file coverage, deterministic assignment and
  invalid input handling locally. Compare hosted runs separately before
  crediting the timing target.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` adds deterministic partitioning across CI jobs.
- `ci-supply-chain` retains full native verification on each OS across its
  matrix jobs.

## Impact

Local delivery covers the test runner, npm command, CI workflow, regression
tests and contributor contracts in `AGENTS.md`, `.github/AGENTS.md` and
`scripts/AGENTS.md`. The default `npm test` command retains its full inventory
and platform scheduling. Publication and hosted verification require separate
authorization.

---
metadata_version: 1
artifact: proposal
change: managed-ci-runners-avrea-vs-blacksmith-benchmark-01m9hcs0ymkk3bapqb7wbtbcz9
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/542
---

## Why

Compare the existing verification workload on GitHub, Avrea, and Blacksmith
runners before making any change to required CI.

## What Changes

- Add a manually dispatched benchmark with provider, OS, and Windows shard
  choices. Report dependency installation, test, and build durations per job.
- Probe Windows image parity using the fixture tools that native verification
  requires.
- Cover workflow isolation, runner selection, and supply-chain controls in
  the existing offline test suites.

## Capabilities

### Modified Capabilities

- `ci-supply-chain`

## Impact

Required CI and its `verify` check retain their current workflow, runner
matrix, and test inventory. The Driver implements, verifies, and commits
locally under the phase brief for issue #542. Independent review,
publication, and live benchmark dispatch require separate authority.

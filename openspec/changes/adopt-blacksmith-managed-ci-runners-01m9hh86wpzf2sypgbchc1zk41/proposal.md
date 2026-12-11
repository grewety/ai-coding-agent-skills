---
metadata_version: 1
artifact: proposal
change: adopt-blacksmith-managed-ci-runners-01m9hh86wpzf2sypgbchc1zk41
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/547
---

## Why

Use the Blacksmith runner capacity evaluated in the manual benchmark for
trusted CI runs while preserving a free GitHub-hosted path for forks and
other repositories.

## What Changes

- Select the native matrix from fixed runner tables using verified event
  identity. Preserve the focused documentation route and required `verify` check.
- Adopt one Ubuntu job, two macOS shards and six Windows shards on Blacksmith.
  Keep one Ubuntu job, one unsharded macOS job and eight Windows shards on
  GitHub-hosted runners.
- Add a one- or two-shard macOS choice to the manual benchmark and run its
  Windows workload in PowerShell.
- Verify both layouts and the routing rules in the existing offline suites.

## Capabilities

### Modified Capabilities

- `ci-supply-chain`
- `native-test-scheduling`

## Impact

The workflows, candidate gate, and existing tests and operational guidance
change together. This phase delivers one locally verified commit. Independent
review, publication and live timing measurements belong to later phases.

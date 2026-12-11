---
metadata_version: 1
artifact: proposal
change: fixture-parity-manifest-completeness-and-shm-probe-01m9hkn5q5kjyy3x1ce7cq7410
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/555
---

## Why

The local candidate gate can miss deleted fixture-shard entries that hosted
verification requires. A Linux regression test also assumes its shared-memory
scratch directory is writable, which restricted containers may prevent.

## What Changes

- Require every CI-enforced suite in the fixture-shard manifest and report how
  to restore a missing entry.
- Simplify the Ubuntu matrix count check and preserve the one-job requirement.
- Skip the Linux shared-memory regression with a reason when its scratch
  directory is unavailable or unwritable.

## Capabilities

This local verification change uses `skip_specs: true`.

## Impact

The Driver owns local implementation, verification, and the branch commit.
The Supervisor owns independent review and publication. CI workflows, fixture
estimates, and the test-file inventory are outside the scope.

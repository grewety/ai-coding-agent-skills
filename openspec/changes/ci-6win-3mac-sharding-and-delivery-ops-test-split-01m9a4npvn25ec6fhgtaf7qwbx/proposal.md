---
metadata_version: 1
artifact: proposal
change: ci-6win-3mac-sharding-and-delivery-ops-test-split-01m9a4npvn25ec6fhgtaf7qwbx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/320
---

## Why

The slowest Wave 20 Windows test step took 637 seconds. The delivery-operations
suite is a large unit of work that the job scheduler cannot distribute.

## What Changes

- Split delivery operations into three independently scheduled suites while
  preserving every test and its existing platform prerequisites.
- Use six Windows and three macOS jobs with recalibrated file weights, keeping
  the single Ubuntu job and required aggregate check.
- Target a five-minute hosted critical path, with comparable hosted timings
  required before crediting the improvement.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` defines the expanded native matrix, weighted
  partitioning and preservation of the delivery-operations inventory.

## Impact

The change affects CI, test scheduling and test files. Local implementation
and commit are authorized by the phase brief. Independent review, publication
and hosted acceptance remain Supervisor responsibilities.

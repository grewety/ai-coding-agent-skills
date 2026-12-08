---
metadata_version: 1
artifact: design
change: ci-6win-3mac-sharding-and-delivery-ops-test-split-01m9a4npvn25ec6fhgtaf7qwbx
---

## Context

The job scheduler assigns entire test files to duration-weighted shards. The
delivery-operations suite currently includes wiki runtime, brief custody and
Supervisor fixtures in one job assignment.

## Decisions

- Separate wiki runtime, brief custody and Supervisor fixtures into three entry
  points. Keep shared setup in the existing fixture module and preserve the
  suite-specific environment and platform guards.
- Calibrate Windows and macOS estimates from both Wave 20 runs using the
  previous shard assignments and local timings for the three split suites.
  Keep the deterministic greedy assignment and native process limits.
- Extend the existing matrix and its contract checks together. Promote the
  spec delta with the repository's authorized archive procedure.

## Risks

Hosted runner and fixture contention vary across runs. Local timings inform
the relative split weights, while observed candidate timings are needed to
confirm the five-minute target on all three platforms.

## Calibration

The test steps from PRs #317 and #318 ran under the same earlier matrix and
weight table. For each former job, use the slower observed test step and give
65% of its time to the old relative file weights and 35% equally to the files
for shared overhead. Divide the resulting delivery-operations estimate using
the sum of local Windows TAP case durations for each suite.

| Suite | Top-level cases | Local test time |
| --- | ---: | ---: |
| Wiki runtime | 29 | 123.7 s |
| Brief custody | 12 | 199.2 s |
| Supervisor | 52 | 229.2 s |

The calibrated assignments span 285.4–285.7 seconds over six Windows jobs and
263.6–266.7 seconds over three macOS jobs. The estimates cover the test step.

## Migration Plan

The updated workflow runs the expanded matrix on the next native verification
event. Review the hosted results by platform and compare the slowest candidate
job with comparable runs before crediting the target.

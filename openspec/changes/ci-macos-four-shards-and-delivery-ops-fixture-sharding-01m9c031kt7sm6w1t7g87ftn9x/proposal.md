---
metadata_version: 1
artifact: proposal
change: ci-macos-four-shards-and-delivery-ops-fixture-sharding-01m9c031kt7sm6w1t7g87ftn9x
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/390
---

## Why

Wave 33 identified the two-shard macOS matrix and two long delivery-operations suites as native PR verification bottlenecks. Four macOS jobs and independent fixture workers for the long suites target a shorter critical path. Comparable hosted runs are required to measure the improvement.

## What Changes

- Balance four macOS jobs using the existing calibrated file weights and separate the delivery-operations hotspots.
- Run the delivery-operations Briefs and Supervisor suites in three fixture shards each where native fixture splitting is enabled. Preserve standalone execution and existing platform and opt-in guards.
- Keep the required aggregate check, workflow action pins, checkout protections and complete per-OS inventory.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` defines the current macOS matrix and fixture allocation for both suites.

## Impact

The native verification workflow, scheduling code and verification tests change. Skill packages and current specs stay outside this candidate's scope. The Driver owns the local candidate and the Supervisor owns independent review and publication.

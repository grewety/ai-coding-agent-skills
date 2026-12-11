---
metadata_version: 1
artifact: proposal
change: check-candidate-headroom-and-fixture-sum-parity-01m9hdzqyph11k248j4v99vv5a
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/543
---

## Why

The local candidate gate is 114 bytes below its script headroom threshold. Its
fixture registration check also misses drift in the worker totals that native CI
checks and currently emits a module import error on Node 22.0–22.14.

## What Changes

- Extract fixture duration validation and reduce the candidate script to less
  than 45,500 bytes.
- Verify worker totals for the nine CI-enforced suites and synthetic calibrated
  suites. Keep duplicate detection and the existing legacy duration exemptions.
- Report a clear upgrade diagnostic on Node versions without synchronous
  module hooks.

## Capabilities

Local verification tooling only. The change uses `skip_specs: true`.

## Impact

Issue #543 covers local implementation, verification, and one branch commit.
The Supervisor owns independent review and publication. CI workflows, fixture
estimates, and the 75-file test inventory are outside this change.

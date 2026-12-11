---
metadata_version: 1
artifact: proposal
change: fixture-parity-worker-count-and-minimum-check-01m9hh8716aan019t1wtkrmaf0
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/549
---

## Why

The local candidate gate checks total fixture duration. A changed worker array
can preserve that total and still fail the native shard tests because the array
has the wrong number of workers or the suite has too few registered fixtures.

## What Changes

- Enforce the fixed worker counts for the nine suites covered by the native
  worker-sum assertions.
- Require calibrated suites to register more fixtures than they have workers.
- Report the suite, expected and actual counts, and the paths to check.
- Add regression tests to the existing candidate test file.

## Scope and Authority

This change covers local verification tooling, its tests, and these OpenSpec
records. The existing legacy and integration-suite exemptions remain in effect.
The Driver owns local verification and one branch commit. The Supervisor owns
independent review and GitHub publication.

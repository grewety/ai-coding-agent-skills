---
metadata_version: 1
artifact: proposal
change: sinks-arrow-label-regex-and-air-test-depth-polish-01m9njnz8w5jy0f8grch74d7nm
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/862
---

## Why

The sink scanner misses closures over later filesystem declarations and can extend loop shadows into the next statement. Review replay and predecessor tests leave several source fields indistinguishable.

## What Changes

- Scope expression arrows and recognize labeled statements and regex endings.
- Share statement extent logic with existing token helpers to restore scanner headroom.
- Exercise replay provenance and individually vary predecessor bindings.

## Capabilities

No capability changes. Existing candidate checks and review contracts remain in force.

## Impact

Only the two repository scanner modules and their candidate and review tests change. No package or current specification changes are required.

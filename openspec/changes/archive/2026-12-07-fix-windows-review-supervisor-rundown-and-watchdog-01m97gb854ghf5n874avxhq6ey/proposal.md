---
metadata_version: 1
artifact: proposal
change: fix-windows-review-supervisor-rundown-and-watchdog-01m97gb854ghf5n874avxhq6ey
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/269
---

# Fix Windows review supervisor settlement

## Why

Windows review supervision can report a supervisor failure when a departing Job member still appears in the process list or when the outer watchdog expires during valid settlement.

## What Changes

- Keep polling an inaccessible Windows Job member until it leaves the Job or the supervisor terminates the Job.
- Allow 15 seconds of outer watchdog headroom for helper startup and settlement.
- Exercise transient and persistent access denial deterministically and synchronize the affected package and plugin patch versions.

## Capabilities

The existing bounded process-tree settlement requirement covers this correction. The change declares zero spec deltas.

## Impact

The canonical supervisor in `autonomous-implementation-review`, the shared Windows shim supervisor embedded in reviewer and delivery discovery, the probe deadline calculation, regression tests, and current distribution metadata and version guidance are in scope. Review request and receipt formats and the configured review timeout remain compatible. The Phase 1 and 2 grant covers local planning, implementation, verification, and commits.

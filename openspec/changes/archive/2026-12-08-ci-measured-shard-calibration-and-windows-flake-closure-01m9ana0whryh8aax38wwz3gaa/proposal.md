---
metadata_version: 1
artifact: proposal
change: ci-measured-shard-calibration-and-windows-flake-closure-01m9ana0whryh8aax38wwz3gaa
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/340
---

## Why

Wave 24 per-file timings identify the suites behind slow Windows and macOS jobs. Windows setup fixtures still hit transient cleanup and startup failures, and documentation shell fixtures need to run from native PowerShell. Failed Claude results need bounded protocol diagnostics to explain their rejection.

## What Changes

- Calibrate native shard weights from both Wave 24 runs and separate the suites responsible for the slowest jobs.
- Keep a final timing summary when an interrupted fixture leaves invalid or incomplete telemetry.
- Retry transient setup fixture cleanup, record the timeout probe descendant PID at startup, and find Git for Windows' shell for the documentation fixtures.
- Report recognized Claude termination metadata in unsuccessful result diagnostics and suppress unknown values.

The Driver owns local implementation, verification, commit, and handover. The Supervisor owns independent review and publication.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` specifies measured calibration, deterministic assignment, and incomplete timing behavior.
- `worktree-readonly-review` specifies credential-free unsuccessful Claude result diagnostics.

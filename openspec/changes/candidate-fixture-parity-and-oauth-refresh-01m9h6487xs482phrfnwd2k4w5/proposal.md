---
metadata_version: 1
artifact: proposal
change: candidate-fixture-parity-and-oauth-refresh-01m9h6487xs482phrfnwd2k4w5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/537
---

## Why

Missing fixture calibration can pass local candidate verification and fail in
hosted CI. The expired Claude OAuth hint can emit a stdin warning and report
failure after refreshing credentials.

## What Changes

- Check registered fixtures for missing or invalid durations and duplicate
  names during local candidate verification.
- Give operators a Claude OAuth refresh command with closed stdin and tools
  disabled. Keep credential validation fail-closed and test recovery offline.
- Retain positive static-scope coverage for property access and locate the
  release-note fixture by its content.

## Capabilities

`scope_specs: none`. These changes affect local verification and diagnostics.

## Impact

Local delivery includes the scripts, their existing test files, and these
OpenSpec artifacts. Independent review and publication remain with the Supervisor.

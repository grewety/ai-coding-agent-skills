---
metadata_version: 1
artifact: proposal
change: pr-watch-single-call-snapshot-01m993ak4p359ebfw99d770tq8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/285
---

GitHub Issue: #285

## Why

Supervisors gather pull request, CI, review and platform health evidence from several commands to diagnose a stopped or slow PR. A single read-only invocation can report the evidence and distinguish runner acquisition failures from failed CI steps.

## What Changes

- Add a packaged CLI that emits a compact exact-head PR snapshot with one of seven evidence-based states.
- Verify classification and transport boundaries offline and update the operations distribution metadata.

## Capabilities

### New Capabilities

- `pr-watch-snapshot`: Observe GitHub pull request, CI, review and Actions health evidence in one read-only invocation.

### Modified Capabilities

None.

## Impact

Adds a standalone Node 22+ script to the release-train-supervisor skill and delivery-operations bundle. Live use requires authenticated GitHub CLI read access. Existing protected settlement and publication procedures continue to govern delivery.

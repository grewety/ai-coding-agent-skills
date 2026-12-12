---
metadata_version: 1
artifact: proposal
change: native-test-scheduling-spec-headroom-relief-01m9krhva5780xh2z99g28qvsc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/743
---

## Why

The native test scheduling specification occupies 35,037 bytes. Shorter prose restores room for future scheduling requirements.

## What Changes

- Reclaim at least 3,000 bytes and project the current specification below 32,000 bytes with a modified-requirements delta.
- Keep requirement and scenario identities, scheduling behavior, platform rules, and acceptance criteria compatible with the current specification.
- Limit this phase to local OpenSpec artifacts, verification, and a local commit.

## Capabilities

### Modified Capabilities

- `native-test-scheduling`: Tighten existing requirements and scenarios while preserving their meaning.

## Impact

The delta affects the specification when archived. The test runner, workflows, and test inventory retain their current behavior.

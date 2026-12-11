---
metadata_version: 1
artifact: proposal
change: openspec-integration-spec-wording-precision-01m9kk63qsmhp7fxcnazg3qd87
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/730
---

## Why

The Wave 94-C review identified six places where condensed wording made the scope of existing OpenSpec integration rules less explicit.

## What Changes

- Clarify which scenario list bullets are barred and explicitly skip archived deltas.
- Identify the detached clone as the candidate clone and limit eligible increases to caps.
- Clarify where migration fields must be documented, which repository root is checked, and when missing or stale parent proof prevents gate reuse.
- Keep the projected integration spec below 30,650 UTF-8 bytes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration`: Restore precise wording in six existing requirements.

## Impact

The change adds a delta for `openspec-integration`. The six clarifications preserve existing rules and require no runtime changes.

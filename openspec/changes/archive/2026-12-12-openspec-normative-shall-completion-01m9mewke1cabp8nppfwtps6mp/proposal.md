---
metadata_version: 1
artifact: proposal
change: openspec-normative-shall-completion-01m9mewke1cabp8nppfwtps6mp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/783
---

## Why

Three of the 22 current specifications still use MUST. Using SHALL consistently makes obligations easier to find across the full specification set.

## What Changes

Replace 52 standalone occurrences of MUST with SHALL in 48 requirements. Preserve every prohibition, condition and scenario.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration` adopts SHALL in 46 requirements.
- `lossless-closeout-evidence` uses SHALL NOT in Runnable lossless evidence commands.
- `openspec-protected-finish` uses SHALL NOT in the Blocked sync scenario of Separate post-release skill sync.

## Impact

Only the three specification deltas affect the archived result. Delivery behavior, permissions, tooling and published packages stay unchanged.

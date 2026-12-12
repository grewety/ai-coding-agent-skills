---
metadata_version: 1
artifact: proposal
change: delivery-operations-remaining-34kb-pure-helper-split-01m9nfc0vqfw1x5kmfxbwbd77t
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/853
---

## Why

Four delivery operations scripts exceed 34,000 bytes. Moving related calculations into smaller modules restores room for maintenance without expanding either package.

## What Changes

- Group worktree matching and environment guidance with wiki brief and runtime helpers.
- Group Wave-Train bounds and Core prompt checks with Supervisor decision and prompt helpers.
- Test the original exports and synchronize the skill, CLI and plugin versions.

## Capabilities

No capability changes. Existing commands, admission rules and side effects remain unchanged.

## Impact

Wiki Delivery Sync 1.16.7 retains 38 files and Release Train Supervisor 1.14.4 retains 23 in delivery-operations 1.23.8. The change includes packaging tests and installation guides.

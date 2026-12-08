---
metadata_version: 1
artifact: proposal
change: wiki-delivery-sync-script-headroom-and-delivery-specs-trim-01m9ardkjk1g4yyhttvh0dks05
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/346
---

## Why

Three wiki scripts exceed 41,500 bytes. The delivery wiki and release train supervision specs need space for future requirements.

## What Changes

- Move pure helpers into existing wiki runtime modules while preserving CLI behavior, exports and package inventory.
- Condense both capability specs through deltas that preserve requirements, scenarios and fail-closed conditions.
- Release wiki sync and the wiki CLI at 1.10.3 and the delivery operations bundle at 1.16.3. Synchronize current release companions.

## Capabilities

### Modified Capabilities

- `delivery-wiki` retains wiki lifecycle and custody behavior while reducing spec size.
- `release-train-supervision` retains Supervisor behavior and phase authority while reducing spec size.

---
metadata_version: 1
artifact: proposal
change: wiki-delivery-sync-upgrade-and-check-fixes-01map37xzprrvr9w7vx39pv3ym
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/998
---

## Why

Strict checks can block upgrades on documentation URLs and parked PR history. Operators need advance notice before a replacement changes pre-commit behavior.

## What Changes

Recognize MCP path boundaries, distinguish parked history from active submissions, document manual migration and preview strict findings offline. Preserve existing exit codes, custody rules and vault ownership.

## Capabilities

### Modified Capabilities

- `delivery-wiki` covers strict checks and upgrade previews.

## Impact

Local wiki runtime, tests, guidance and distribution pins only. No automatic migration, issue creation, publication, profile or downstream vault edits. Issue identity awaits separate authorization.

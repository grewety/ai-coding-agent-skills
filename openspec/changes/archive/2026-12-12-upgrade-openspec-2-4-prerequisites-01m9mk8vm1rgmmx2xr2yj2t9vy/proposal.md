---
metadata_version: 1
artifact: proposal
change: upgrade-openspec-2-4-prerequisites-01m9mk8vm1rgmmx2xr2yj2t9vy
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/789
---
# Upgrade OpenSpec prerequisites to 2.4.0

## Why

Operators need a reproducible CLI and workflow inventory before relying on preset links, dedicated checkouts or update previews. Older clients silently ignore preset links.

## What Changes

- Pin the release, seven workflows and optional router across CI, guidance and compatibility tests.
- Keep optional configuration behind operator review and preserve the native task authority.

## Capabilities

### Modified Capabilities

- `openspec-integration` governs optional configuration and update previews.
- `ci-supply-chain` validates with the pinned CLI.

## Impact

The development bundle and prerequisite documentation change together. Node 22.20.0+ remains required. No installed profiles, stores or project configuration change.

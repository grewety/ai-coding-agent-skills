---
metadata_version: 1
artifact: proposal
change: async-decision-gates-and-hermes-orchestrator-adapter-01m9e49f0ya31y5pyx80fctn3t
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/481
---

## Why

Operators need to resolve Wave-Train governance stops without staying in the
Supervisor's original terminal session.

## What Changes

- Add private asynchronous Decision Cards with exact, replay-safe replies.
- Make terminal the default and allow explicitly configured Orca, webhook and
  Hermes notifications. Pause Wave-Train claims while a card is pending.
- Document a separately qualified Hermes Supervisor profile, heartbeat launch,
  Driver handoff and memory isolation. Preserve ADR 001 Direct-CLI review.

## Capabilities

### New Capabilities

### Modified Capabilities

- `release-train-supervision` adds async governance stops and a qualified
  optional Hermes route.

## Impact

Update the two delivery operations packages, distribution versions, docs and
offline fixtures. Local Driver authority covers the scoped implementation,
gates and one commit. Supervisor review and protected publication follow the
existing phase boundaries. Host profile setup and live qualification are
separate operations.

---
metadata_version: 1
artifact: proposal
change: clean-wiki-primary-checkout-and-atomic-brief-commits-01m951sw7r9x9ak67yhvdgh89b
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/265
---

## Why

Runtime updates in tracked wiki briefs dirty the primary checkout and block parallel worktree creation. Durable transitions need a scoped local commit, and wave startup needs observable checkout hygiene.

## What Changes

- Offer path-scoped local commits for durable brief and log operations.
- Store runtime observations in private delivery records and display them alongside wiki and repository observations.
- Verify linked wiki checkout identity and check both primary checkouts before wave planning.
- Isolate Windows custody fixtures from inherited temporary-directory ACLs.

## Capabilities

### New Capabilities

- `wiki-checkout-hygiene`: durable transition commits, private runtime telemetry and checkout hygiene.

`delivery-wiki` uses 44,320 of its 45,000 bytes and `release-train-supervision`
uses 44,952. A separate capability keeps both current specs within their byte
caps. Their durable brief, claim and Supervisor requirements still apply.
Private telemetry supplies observations alongside those records.

### Modified Capabilities

None.

## Impact

Wiki CLI and installed runtime inventory, Supervisor guidance, delivery documentation, packaging versions and synthetic fixtures.

---
metadata_version: 1
artifact: proposal
change: pr-watch-pending-aggregate-checks-and-delivery-wiki-spec-polish-01m9awc3p345rpb6j1jzj3bscw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/351
---

## Why

The required `verify` aggregate appears only after its matrix jobs finish. The exact-head watcher can stop before that aggregate is available. The delivery wiki lease recovery spec also needs to state explicitly when automatic replacement is allowed.

## What Changes

- Keep bounded exact-head polling while a required check is absent and another check is pending. Fail closed if the inventory settles with the required check still missing or if its name has multiple matches.
- Check for ambiguous required names in the Supervisor snapshot and cover the delayed aggregate with regression fixtures.
- Clarify claim recovery in the delivery wiki delta and tighten the wiki release note.
- Synchronize the Delivery and Supervisor patch releases and their marketplace bundles.

## Capabilities

### Modified Capabilities

- `openspec-protected-finish` defines bounded settlement for a delayed required check.
- `delivery-wiki` states the conditions for automatic lease replacement and logging.

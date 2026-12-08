---
metadata_version: 1
artifact: proposal
change: pr-watch-snapshot-aggregate-runner-outage-and-delivery-wiki-headroom-01m9b0vr4bbj5xpbftsbgtzfrz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/361
---
## Why

A failed `verify` aggregate can obscure a hosted runner acquisition outage on an otherwise healthy verification run. The delivery wiki specification also has only a few bytes left under its size ceiling.

## What Changes

- Recognize a failed aggregate explained by verified runner outages in its own run and surface the affected jobs and run IDs.
- Preserve real CI failures and existing read-only evidence checks.
- Compact the delivery wiki specification to at most 33,000 UTF-8 bytes after archive, preserving its requirements and scenarios.
- Publish the changes in the Supervisor and delivery-operations bundle patch versions.

## Capabilities

### Modified Capabilities

- `pr-watch-snapshot`: Classify aggregate failures using evidence from the same workflow run.
- `delivery-wiki`: Condense requirement and scenario wording while preserving behavior.

## Impact

Affects the Supervisor snapshot script, its regression tests, and version companions. The delivery wiki runtime and CI workflow are outside scope.

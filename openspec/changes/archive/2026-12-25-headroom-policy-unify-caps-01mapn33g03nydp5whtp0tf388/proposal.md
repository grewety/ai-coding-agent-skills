---
metadata_version: 1
artifact: proposal
change: headroom-policy-unify-caps-01mapn33g03nydp5whtp0tf388
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1011
---

## Why

Conflicting spec limits and tight package counts discourage clear requirements and small, focused modules.

## What Changes

Use the candidate gate’s existing spec thresholds for every capability. Allow 60 files each in OpenSpec Delivery, Autonomous Implementation Review and Wiki Delivery Sync. Require contributors to preserve clarity, modularity and invariants when limits bind.

## Capabilities

### Modified Capabilities

- `openspec-integration` governs spec and delivery package headroom.
- `contained-independent-review` and `delivery-wiki` govern reviewer and wiki inventories.
- `exclusive-worker-runtime` and `intent-driven-adr` also constrain distribution counts.

## Impact

Update repository guidance, candidate checks and distribution tests. Leave shipped bytes, version pins and runtime preflight unchanged.

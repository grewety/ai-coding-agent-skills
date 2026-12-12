---
metadata_version: 1
artifact: proposal
change: reviewer-monolith-pure-helper-split-01m9mxgfbkybd52c8jpzjjh8cg
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/807
---

## Why

Stream parsing and schema checks occupy much of four reviewer scripts. Moving these pure functions into dedicated modules leaves room to maintain the execution code.

## What Changes

- Preserve existing imports and review behavior while separating stream auditing and request validation.
- Pin both helpers for current runtimes and preserve replay of independently pinned historical packages.
- Update package inventories, versions, guides and regression tests.

## Capabilities

No capability changes. This internal refactor requires no delta specs.

## Impact

The optional reviewer package gains two scripts. OpenSpec Delivery verifies their bytes offline. Existing qualification and review boundaries stay unchanged.

---
metadata_version: 1
artifact: proposal
change: readonly-review-home-alias-containment-and-shard-stderr-guards-01m9jywjaamgyz9vr6x5w2jpxc
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/687
---

## Why

The Windows read-only review fixture needs to cover a `HOME` alias that resolves into Git metadata. The shard CLI fixture needs to distinguish the error reported for each rejected index or count.

## What Changes

- Verify that the Windows AgY host environment falls back to the canonical profile when `HOME` is an alias for excluded Git metadata.
- Verify the stderr diagnostics for malformed shard selectors, an index above the shard count, and a count above the test inventory.

## Impact

The change strengthens existing tests and preserves production behavior, the native test inventory, and shard layouts.

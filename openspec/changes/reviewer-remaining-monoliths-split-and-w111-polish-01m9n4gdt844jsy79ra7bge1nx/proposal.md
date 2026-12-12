---
metadata_version: 1
artifact: proposal
change: reviewer-remaining-monoliths-split-and-w111-polish-01m9n4gdt844jsy79ra7bge1nx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/828
---

## Why

Four reviewer entrypoints are close to 40,000 bytes. Circular imports also make validation depend on module initialization order.

## What Changes

Move existing checks into reviewer-owned helpers, preserve public exports and add regression tests for citations, retries, spending and packet replay. Publish the version pins for skill 0.38.19 and bundle 1.28.19 in the local distribution sources.

## Impact

The package retains 44 files and the same runtime contracts. No capability requirements change, so this refactor has no spec delta. External review and publication remain with the Supervisor.

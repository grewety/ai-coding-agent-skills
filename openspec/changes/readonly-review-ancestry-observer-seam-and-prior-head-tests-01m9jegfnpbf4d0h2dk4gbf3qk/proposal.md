---
metadata_version: 1
artifact: proposal
change: readonly-review-ancestry-observer-seam-and-prior-head-tests-01m9jegfnpbf4d0h2dk4gbf3qk
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/639
---

## Why

The read-only review runner's ancestry test hook supplies the result of the Git
check. A caller can use it to make divergent revisions appear related.

## What Changes

- Replace the override with an argument observer and enforce ancestry with Git.
- Verify the exact ancestry arguments for standard and incremental reviews and
  exercise divergent history with the observer attached.

## Impact

The repository's read-only review runner and its existing fixture tests change.
The CLI and current OpenSpec requirements retain their existing contract.

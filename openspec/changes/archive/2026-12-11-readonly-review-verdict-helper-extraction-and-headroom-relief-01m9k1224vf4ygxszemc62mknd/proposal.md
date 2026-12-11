---
metadata_version: 1
artifact: proposal
change: readonly-review-verdict-helper-extraction-and-headroom-relief-01m9k1224vf4ygxszemc62mknd
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/693
---

## Why

The read-only review runner is 41,872 bytes against a 49,500-byte cap. Moving
verdict parsing into its own module frees space for future runner changes.

## What Changes

Extract verdict parsing, candidate output prefix detection, and reviewer
transcript validation into a pure module. Keep the runner below 32,000 bytes
and the helper below 16,000 bytes. Preserve the runner's public imports,
CLI flags, diagnostics, and JSON output.

## Capabilities

This behavior-preserving refactor uses `skip_specs: true`.

## Impact

The change covers the repository review runner, its helper and ownership
documentation, and the local OpenSpec record. The existing test inventory
and dependencies are preserved. The Supervisor owns independent review and
publication.

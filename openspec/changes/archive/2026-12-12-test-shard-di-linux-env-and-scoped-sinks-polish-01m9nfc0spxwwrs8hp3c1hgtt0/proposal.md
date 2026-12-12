---
metadata_version: 1
artifact: proposal
change: test-shard-di-linux-env-and-scoped-sinks-polish-01m9nfc0spxwwrs8hp3c1hgtt0
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/852
---

## Why

Linux worker environment coverage depends on the spelling of runner source. Suite hints miss static template imports, and local filesystem bindings can cause unrelated code to fail the candidate check.

## What Changes

- Exercise worker environment isolation and transformation through a shared launch helper.
- Discover dynamic imports with complete template literal paths.
- Resolve runtime filesystem namespaces and destructured sink aliases in their declaring scopes.

## Capabilities

The change maintains existing repository verification behavior without adding a product capability or changing the published skills. No spec delta is required.

## Impact

Only the local test runner, suite hints, candidate sink analysis and their regression tests change. Scheduling policy, added-line enforcement and package inventories stay unchanged.

---
metadata_version: 1
artifact: proposal
change: multi-agent-harness-manifests-and-install-parity-01m9q9jc6rpp0d0q8qw9ye049e
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/906
---

## Why

Users need to find the same reviewed skills across plugin catalogs and workspace agents without silently enabling orchestration.

## What Changes

Expose only core in the portable, Codex and Cursor descriptors. Preserve all four Claude selections, package bytes and distribution build. Document workspace routes and optional package installation in the guide, update `AGENTS.md` and cover parity in `tests/harness-manifests.mjs`.

## Capabilities

### Modified Capabilities

- `local-skill-installation` adds cross-host discovery and routing contracts.

## Impact

Only repository descriptors, documentation, tests and this plan change. The Wave 128 grant ends at local commit and handover. Review, publication, integration and archive remain with the Supervisor. No profile changes or client execution qualification.

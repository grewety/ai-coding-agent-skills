---
metadata_version: 1
artifact: design
change: multi-agent-harness-manifests-and-install-parity-01m9q9jc6rpp0d0q8qw9ye049e
---

## Context

The Claude catalog already partitions nine canonical packages. A single repository root may resolve to the same manifest for every catalog entry.

## Goals / Non-Goals

Make explicit selections testable across clients. Keep distribution generation, skill prose, docs-lab and installed profiles unchanged.

## Decisions

Codex and Cursor can resolve every `./` entry to the same core manifest, ignoring per-entry skill lists. Advertise only `openspec-development` there and keep all four independent selections in Claude. Direct optional installs to selected package directories or verified bundle ZIPs. Keep workspace pointers relative to the checkout and preserve explicit adoption and phase checks.

Record ownership in `AGENTS.md`. Import `tests/harness-manifests.mjs` from the documentation suite to compare against the Claude core entry without changing the calibrated shard inventory.

## Risks / Trade-offs

Catalog drift blocks tests until mirrors are synchronized. A parser accepting metadata does not establish runtime isolation. Document client checks and fallback paths. Revert the descriptors and guide together to withdraw discovery.

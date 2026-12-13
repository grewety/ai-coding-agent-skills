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

Mirror catalog metadata in checked-in descriptors so discovery works before a build. Compare them dynamically in CI. Limit root selections to core. Where a host ignores selectors or scans the entire tree, require a separately staged bundle or individual package. Keep workspace pointers relative to the checkout and preserve explicit adoption and phase checks.

## Risks / Trade-offs

Catalog drift blocks tests until mirrors are synchronized. A parser accepting metadata does not establish runtime isolation. Document client checks and fallback paths. Revert the descriptors and guide together to withdraw discovery.

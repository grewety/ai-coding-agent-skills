---
metadata_version: 1
artifact: design
change: openspec-integration-spec-wording-precision-01m9kk63qsmhp7fxcnazg3qd87
---

## Context

The current integration spec has 4,001 bytes of headroom under its 34,500-byte ceiling. Six review advisories call for restoring qualifiers removed during compression.

## Goals / Non-Goals

- Restore the six qualifiers and retain every requirement and scenario heading, identifier, threshold, cadence, and normative polarity within the affected requirements.
- Keep the current spec untouched during local delivery and its projected archive size below 30,650 UTF-8 bytes.
- Runtime, tooling, and other requirements are outside scope.

## Decisions

Use a single `MODIFIED Requirements` delta with the six complete requirement blocks. Change only the affected clauses. Give the archived-delta exclusion its own scenario bullet and make missing or stale parent proof an explicit alternative trigger for rejecting gate reuse.

## Risks / Trade-offs

Copying whole requirement blocks can introduce unintended wording changes. Compare the delta against the current spec and run strict validation, metadata validation, the targeted fixtures, the build, and the candidate gate to verify scope and projected size.

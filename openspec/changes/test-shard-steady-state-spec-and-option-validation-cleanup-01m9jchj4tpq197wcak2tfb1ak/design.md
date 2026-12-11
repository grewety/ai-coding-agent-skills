---
metadata_version: 1
artifact: design
change: test-shard-steady-state-spec-and-option-validation-cleanup-01m9jchj4tpq197wcak2tfb1ak
---

## Context

The existing seed groups provide the placements required by the scheduling contract. The archived spec projection needs more byte headroom.

## Goals / Non-Goals

Pin the existing placements in the spec and tests, validate the caller option, and project below 38,000 bytes. Keep placement logic, weights, ceilings, CI and test file inventory unchanged.

## Decisions

- Validate the shape at the partitioner boundary on every layout. Apply valid caller groups only on `win32/6`.
- Replace both affected requirements via a MODIFIED delta, preserving their existing scenarios and expressing the current placements directly.

## Risks / Trade-offs

Concise scheduling clauses can accidentally omit a constraint. Compare the full replacement requirements with the originals and verify the four layouts against the baseline.

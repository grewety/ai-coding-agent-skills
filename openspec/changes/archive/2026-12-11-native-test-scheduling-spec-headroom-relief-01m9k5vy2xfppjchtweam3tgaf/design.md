---
metadata_version: 1
artifact: design
change: native-test-scheduling-spec-headroom-relief-01m9k5vy2xfppjchtweam3tgaf
---
# Design

## Context

OpenSpec applies each modified requirement as a whole block. The archive
projection measures the resulting capability spec, including any requirements
outside the delta.

## Goals

- Project the native test scheduling spec below 35,000 bytes.
- Preserve the meaning and full coverage of the scheduling contract.

## Non-Goals

Scheduler behavior, CI configuration, tests, and byte limits are outside the
scope of this change.

## Decisions

Use complete blocks under `MODIFIED Requirements` for the requirements whose
wording changes. Shorten repeated setup and outcome phrasing while keeping
each scenario's heading, conditions, and assertions in its original block.

Compare heading, inline-code, and numeric inventories within each block.
Read the edited clauses against the current spec to verify polarity, bounds,
and cadence. Use the candidate gate to check semantic lint and archive size.

## Risks and Trade-offs

A shorter clause can lose a condition even when its identifiers and numbers
match. Keep explicit qualifiers where they control platform eligibility,
worker counts, isolation, separation, or when credit can be awarded.

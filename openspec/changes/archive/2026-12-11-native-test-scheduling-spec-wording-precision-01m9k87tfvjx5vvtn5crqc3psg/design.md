---
metadata_version: 1
artifact: design
change: native-test-scheduling-spec-wording-precision-01m9k87tfvjx5vvtn5crqc3psg
---
# Design

## Context

The four advisories affect five requirement blocks. The two worker-load comparisons appear in separate requirements.

## Goals

- Preserve requirement and scenario headings, identifiers, thresholds, cadences, and normative polarity.
- Keep the projected capability spec below 35,100 bytes.

## Non-Goals

Runtime behavior, CI configuration, tests, and publication are outside the local scope.

## Decisions

Copy each affected requirement in full under `MODIFIED Requirements` and replace only the requested clauses. Use semantic lint and archive projection to verify the resulting capability spec.

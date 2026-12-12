---
metadata_version: 1
artifact: design
change: native-test-scheduling-spec-headroom-relief-01m9krhva5780xh2z99g28qvsc
---

## Context

The current native test scheduling specification needs room for future requirements. Its historical timing limits, platform-specific assignments, and fixture safeguards remain part of the contract.

## Goals / Non-Goals

- Project fewer than 32,000 bytes and reclaim at least 3,000 bytes.
- Preserve all requirement and scenario headings, scenario bullets, literal identifiers, numeric bounds, and normative obligations.
- Keep runtime, tooling, workflows, current specifications, and publication outside this phase.

## Decisions

Measure requirement blocks in UTF-8 before editing. Tighten the longest blocks first, then shorten repeated prose elsewhere as needed. Keep each assertion in its original scenario and use complete replacements under `## MODIFIED Requirements`.

Compare the delta with the baseline for structural and semantic preservation. Use the repository archive projector to measure the resulting current specification, and run strict OpenSpec validation, metadata validation, the targeted test suites, the build, and the candidate check before committing.

## Risks / Trade-offs

Concise clauses can hide a platform qualifier or change the scope of a limit. Compare each revised clause against its baseline, including fallback behavior, timing units, placement pairs, and per-shard bounds.

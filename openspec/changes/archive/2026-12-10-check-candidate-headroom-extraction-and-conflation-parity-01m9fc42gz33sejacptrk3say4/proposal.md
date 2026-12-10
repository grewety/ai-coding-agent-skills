---
metadata_version: 1
artifact: proposal
change: check-candidate-headroom-extraction-and-conflation-parity-01m9fc42gz33sejacptrk3say4
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/500
---

## Why

The candidate gate is approaching its script headroom threshold. Its semantic
lint also misses some spellings that combine uncertain reads with absent or
missing entries and lose the distinct fail-closed outcome.

## What Changes

- Extract modified spec semantic lint into a standalone module and preserve
  the existing candidate gate export.
- Detect the same conflation in both word orders and continue accepting
  requirements that preserve uncertain outcomes in a separate clause.
- Check export identity, all eight phrase forms, and archived-delta correctness
  and lint time in the offline candidate gate suite.

## Capabilities

`scope_specs: none`. This tooling change requires no capability spec deltas.

## Impact

The scope covers the candidate gate, its semantic lint module, its tests, and
these change artifacts. The Driver verifies and commits locally. The Supervisor
owns independent review and subsequent delivery.

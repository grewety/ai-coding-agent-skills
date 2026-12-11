---
metadata_version: 1
artifact: design
change: openspec-integration-spec-headroom-relief-01m9ka5d7b9sx56838vd69zk3f
---
# Design

## Context

The repository checks the projected archive result against the current specification. The active change must carry the wording update so the current spec stays under normal promotion control.

## Decisions

- Replace complete requirement blocks under `## MODIFIED Requirements`. Preserve the existing headings and keep each scenario's conditions and outcomes together. Use the plain scenario markers already supported by the spec and its validators.
- Keep each rule's subject, scope, polarity and exceptions explicit. Preserve backticked spans and numeric limits in their original contexts.
- Measure the UTF-8 projection with the candidate gate. Confirm it is strictly below 30,500 bytes and that the candidate reports zero failures, warnings and headroom alerts. Run strict OpenSpec validation, issue-required metadata validation, the three targeted suites and the build before the local commit.

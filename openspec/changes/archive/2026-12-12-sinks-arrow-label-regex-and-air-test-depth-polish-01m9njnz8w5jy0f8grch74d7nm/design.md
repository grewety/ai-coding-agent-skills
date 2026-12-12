---
metadata_version: 1
artifact: design
change: sinks-arrow-label-regex-and-air-test-depth-polish-01m9njnz8w5jy0f8grch74d7nm
---

## Context

The scanner indexes declarations before resolving calls. Concise arrows have callback ranges but previously lacked runtime scopes. A loop binding must expire at the end of its full body.

## Goals / Non-Goals

Preserve straight-line declaration ordering, parameter shadowing and dynamic receiver checks. Keep review runtime behavior unchanged. Exclude publication and independent review from this local phase.

## Decisions

Use callback body offsets and exclusive expression ends to enter and leave function scopes. Reuse balanced token traversal for automatic semicolon insertion and distinguish conditional colons from labels at statement starts. A regex token contains more than a single division slash.

Compare complete replay results with distinct retained and reconstructed values. Change one cloned binding at a time while preserving original citation bytes.

## Risks / Trade-offs

Token heuristics approximate JavaScript syntax. Pair positive captures with negative controls for division, scope leakage and shadowing. Check both module sizes and run the candidate gate against origin/main.

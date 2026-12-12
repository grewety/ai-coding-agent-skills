---
metadata_version: 1
artifact: design
change: check-candidate-sink-module-split-and-full-span-sast-01m9nabn1fnth4cr6brszxmn5x
---

## Context

The gate already reads candidate scripts and computes added lines against a Git base. The scanner can reuse those reads and the shared JavaScript tokenizer.

## Goals / Non-Goals

Keep the existing lint API, report dynamic calls on changed lines and leave unchanged calls alone. Preserve the root script rules. Keep Windows removal behavior unchanged.

## Decisions

The gate supplies Git and cached reads to the sink module to avoid an import cycle. Resolve named imports and simple filesystem destructuring lexically. Classify the first argument separately from the changed tokens up to and including the matching closing parenthesis. This keeps nested arguments and literal or numeric exceptions independent.

## Risks / Trade-offs

Lexical matching cannot resolve arbitrary runtime aliases or shadowed bindings. Synthetic Git fixtures exercise both changed and unchanged calls, including comments and strings. The candidate gate checks the actual diff against origin/main.

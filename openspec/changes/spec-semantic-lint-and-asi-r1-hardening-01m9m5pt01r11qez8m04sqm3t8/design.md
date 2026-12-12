---
metadata_version: 1
artifact: design
change: spec-semantic-lint-and-asi-r1-hardening-01m9m5pt01r11qez8m04sqm3t8
---

## Context

The semantic lint checks modified requirements against the current spec. Callback range detection uses token positions to track parameter bindings in the candidate gate.

## Decisions

- Match `<!-- switch-normative: Requirement name -->` within the modified requirement. The matcher consumes same-line code spans before it can interpret annotations inside them.
- Require matching backtick runs to be on one line. Both normative keyword detection and `only` counting use this rule.
- Resolve `drop-only` at the requirement level for a unique target. A shared requirement and scenario name resolves within the body or scenario block being checked.
- Include `async` in the range only when it shares a line with the following token. Class field automatic semicolon insertion can then leave the following method as a separate range.

## Verification

Exercise both normative switch directions, quoted and mismatched annotations, line and paragraph breaks, and colliding `drop-only` scopes. Verify callback start positions and parameter bindings with both line breaks and same-line modifiers. Run the three scoped test files, both OpenSpec validators, the distribution build and the candidate gate.

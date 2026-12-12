---
metadata_version: 1
artifact: design
change: check-candidate-and-spec-lint-r1-polish-01m9kzh3cy7xzm6p7eymy3ecv6
---

## Context

Archive replay compares historical deltas against current specs that may include later formatting repairs. Active deltas need both formatting and semantic checks regardless of the path used for diagnostics.

## Decisions

- Default formatting checks to enabled. Archive replay passes `formatting: false` and continues to check requirement semantics. Blank-line checks compare scenarios by heading, so a renamed scenario still follows the existing drop annotation rule.
- Remove `of` and `async` from the class-field continuation keywords because each can end an initializer as an identifier. Keep the separate loop-head handling for `for await (... of ...)` and the existing handling for multiline function expressions.

## Verification

Exercise the existing metadata, candidate and OpenSpec reference suites. Run strict OpenSpec validation, issue metadata validation, the distribution build and the candidate gate against `origin/main`.

---
metadata_version: 1
artifact: proposal
change: check-candidate-and-spec-lint-r1-polish-01m9kzh3cy7xzm6p7eymy3ecv6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/764
---

## Why

The Wave 99-B and 99-C reviews found two gaps in the candidate gate. Date-prefixed relative paths could skip formatting checks for active specs, and class fields ending in `of` or `async` could hide dynamic filesystem paths in the next method.

## What Changes

- Require an explicit formatting opt-out for historical spec replay.
- Recognize quoted and computed method heads after class fields ending in `of` or `async`.
- Restore quoted and computed method coverage in relational expressions.

## Impact

This change corrects the candidate gate and extends its existing regression suites.

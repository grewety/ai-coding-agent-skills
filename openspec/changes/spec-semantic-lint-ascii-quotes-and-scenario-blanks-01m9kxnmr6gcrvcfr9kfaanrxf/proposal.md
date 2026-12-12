---
metadata_version: 1
artifact: proposal
change: spec-semantic-lint-ascii-quotes-and-scenario-blanks-01m9kxnmr6gcrvcfr9kfaanrxf
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/757
---

## Why

Spec tightening can introduce typographic punctuation or remove spacing after
scenario headings. Catch both regressions offline before independent review.

## What Changes

- Reject typographic quote and apostrophe characters newly introduced in a
  modified requirement.
- Preserve the blank line after a matching scenario heading when the base
  scenario has one.
- Cover regressions and legacy formatting in the existing metadata test file.

## Impact

The candidate gate checks active modified requirements. The change has no spec
deltas.

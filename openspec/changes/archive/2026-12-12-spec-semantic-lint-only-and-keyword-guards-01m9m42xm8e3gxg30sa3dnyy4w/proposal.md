---
metadata_version: 1
artifact: proposal
change: spec-semantic-lint-only-and-keyword-guards-01m9m42xm8e3gxg30sa3dnyy4w
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/769
---

## Why

Catch changes to exclusivity and normative keywords during local candidate
checks, before they reach paid review. Cover two previously unpinned cases
in the formatting opt-out and class-field sink analysis.

## What Changes

- Check matched modified requirements for newly introduced normative
  keywords and reductions in standalone `only` counts.
- Pin formatting opt-out behavior and callback parameter binding after
  a class field initializer ending in `async`.

## Capabilities

This lint and test change uses `skip_specs: true`.

## Impact

The change affects the offline semantic linter and two existing test suites.
It preserves the candidate CLI contract, archived replay behavior, and test
file inventory. The Driver's authorization covers local implementation,
verification, and one commit.

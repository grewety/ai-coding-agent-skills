---
metadata_version: 1
artifact: proposal
change: readonly-review-overage-warning-and-base-parity-edge-tests-01m9jmppa9b50w1h9tsjpm3n9m
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/660
---

## Why

The read-only review runner rejected successful Claude reviews when Claude used
overage with a warning. A retry that reused the saved prompt path then reported
a generic output collision, leaving the operator to identify which output
blocked the retry.

## What Changes

- Accept Claude's `allowed_warning` overage status when overage use is explicitly
  true and the transcript ends with a valid successful result.
- Identify prompt and verdict collisions by their CLI flags.
- Cover uppercase full-length and abbreviated candidate-report base values in
  the existing offline review suite.

## Capabilities

The existing `worktree-readonly-review` requirements cover allowed overage,
output protection and candidate-report base parity. This change uses
`skip_specs: true`.

## Impact

The change is limited to the read-only review runner, its existing test suite
and this OpenSpec record. Driver authority covers the local candidate and
verification. The Supervisor owns independent review and publication.

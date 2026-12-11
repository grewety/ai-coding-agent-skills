---
metadata_version: 1
artifact: proposal
change: workflow-guard-multihop-quoted-literal-and-expression-edge-fixtures-01m9hwye556vkwz43nwz30n8ft
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/583
---

## Why

The workflow guard needs regression coverage for quoted status text across
multiple dependency hops and for status calls in comparisons and function
arguments. These cases address the two low-severity findings from PR #577.

## What Changes

- Restore a five-job quoted-literal fixture alongside the existing single-hop case.
- Document and test how the scanner assigns polarity to status calls within
  comparisons and function arguments.

## Capabilities

This change extends the existing offline workflow-hardening suite. It uses
`skip_specs: true` because the guard behavior stays the same.

## Impact

The fixtures run in `tests/workflow-hardening.test.mjs` using existing dependencies.

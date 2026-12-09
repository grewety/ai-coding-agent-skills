---
metadata_version: 1
artifact: proposal
change: cli-help-dash-edge-cases-and-readonly-review-json-diagnostic-01m9c5cc51yqp404g0n646b0fx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/401
---
## Why

Candidate reports captured through npm can include a script banner that makes the review runner's JSON error difficult to diagnose. The lifecycle and Pages parity CLIs also need regression coverage for help flags that follow a string option and a literal `--`.

## What Changes

- Identify candidate report paths with non-object input and show how to generate JSON directly.
- Document and test why both help scans stop at a literal `--` after a string option.

## Capabilities

- `worktree-readonly-review`

## Impact

The Driver prepares the local candidate and handover. The Supervisor owns independent review and publication.

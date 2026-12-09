---
metadata_version: 1
artifact: proposal
change: worktree-junction-safety-and-readonly-review-envelope-diagnostics-01m9cqkc2cha7t2nr3dbzqfa43
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/421
---

## Why

Linked dependencies expose the primary checkout to destructive package cleanup from a worktree. Review diagnostics also hide Claude envelope failures and misidentify some mixed prefixes in candidate reports.

## What Changes

- Add isolated dependency copies and explicit retirement of untracked local dependencies.
- Report bounded Claude failure fields and recognized denied tool names.
- Diagnose stacked and multi-line report banners while retaining strict rejection of malformed containers.

## Capabilities

- `worktree-readonly-review`

## Impact

The scope covers the lifecycle and review scripts, their regression suites, and the worktree review spec delta. Existing link and skip modes remain available, and review inputs still require strict validation.

The Driver prepares one local commit and hands it to the Supervisor for review. Review execution, publication, and integration are outside this phase.

---
metadata_version: 1
artifact: proposal
change: w108-r1-r2-contract-units-and-reviewer-docs-polish-01m9mz985d769344tcnyp0kqr5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/813
---
# Enforce documented limits and active change metadata

## Why

Compact byte units can hide incorrect script limits. The reviewer guide also permits 300 more characters than the packaging test allows. Active changes using the legacy issue key need a migration hint.

## What Changes

Check decimal and binary byte units, align the reviewer guide with its packaging test, and flag the legacy issue key in active change metadata.

## Impact

These repository checks leave published packages, current specifications and archived changes unchanged.

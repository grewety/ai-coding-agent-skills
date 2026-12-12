---
metadata_version: 1
artifact: proposal
change: root-script-sast-added-lines-and-w109-contract-polish-01m9n18bdjckwq6ymscj4dr4cg
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/817
---
# Catch unsafe filesystem edits before review

## Why

The local candidate gate misses raw path reads in existing root scripts. Malformed byte limits can also pass validation, and closed reads can fail without identifying the affected artifact.

## What Changes

- Check changed filesystem calls and path expressions against the Git base.
- Validate numeric grouping and compare scaled byte limits with floating-point tolerance.
- Identify the repository path in metadata read errors.

## Impact

Only repository checks and their regression fixtures change. No published skill or capability spec changes.

---
metadata_version: 1
artifact: proposal
change: readonly-review-default-host-oauth-refresh-and-scratch-retry-01m9j38x6wg4z8qkhhnhf48t8k
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/603
---

## Why

An expired host Claude OAuth credential interrupts an otherwise eligible worktree review. On Windows, transient open handles can also make scratch cleanup fail after the reviewer exits.

## What Changes

- Attempt one non-interactive refresh for expired file credentials when the operator opts in with `--host-auth`.
- Retain the manual recovery guidance when refresh fails and retry transient Windows review scratch removal errors.
- Preserve explicit token precedence, repository exclusion, and read-only review controls. Scope is local implementation and verification.

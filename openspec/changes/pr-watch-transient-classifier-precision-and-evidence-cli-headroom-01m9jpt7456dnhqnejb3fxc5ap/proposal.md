---
metadata_version: 1
artifact: proposal
change: pr-watch-transient-classifier-precision-and-evidence-cli-headroom-01m9jpt7456dnhqnejb3fxc5ap
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/665
---

## Why

PR watch can mistake a transport token in a repository name for a retryable
error. The evidence CLI is also close to its packaged script size limit.

## What Changes

- Move the PR-watch polling loop into the existing external verification module.
- Classify transport errors using the process error code and standard error.
- Document the observation attempt count and update the delivery release pins.

## Capabilities

This correction to existing PR-watch behavior uses `skip_specs: true`.

## Impact

The read-only CLI preserves its JSON fields, exact-head checks and
`--settle-all` behavior. The distribution keeps its existing file inventory.

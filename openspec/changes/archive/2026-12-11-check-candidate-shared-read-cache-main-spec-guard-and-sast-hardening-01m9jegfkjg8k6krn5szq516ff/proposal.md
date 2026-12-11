---
metadata_version: 1
artifact: proposal
change: check-candidate-shared-read-cache-main-spec-guard-and-sast-hardening-01m9jegfkjg8k6krn5szq516ff
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/638
---

## Why

Cold Windows worktrees can trigger the recursive cleanup timing warning while
reading sources. The candidate gate also rereads sources across checks and
does not catch same-capability edits to an active delta and its current spec.

## What Changes

Share validated script bytes across candidate checks and time cleanup analysis
after the reads complete. Reject overlapping active delta and current spec
edits while allowing archives. Extend the filesystem sink guard to arrow
bindings and tighten recursive cleanup retry validation and diagnostics.

## Capabilities

This repository tooling change uses `skip_specs: true`.

## Impact

The existing candidate test suite covers staged, unstaged, untracked and
committed spec changes, archive moves, arrow reads, retry expressions and
diagnostic scrubbing.

---
metadata_version: 1
artifact: design
change: harden-review-file-read-bounds-01m9vb0dnrnhh281c9paet5y5h
---

## Context

Both cache probes inspect linked worktrees and ordinary repositories. Git may omit commondir and packed-refs.

## Goals / Non-Goals

Keep cache reuse conditional on trustworthy metadata. Preserve Git fallback, index validation, closed-file guards and review authority. Exclude delivery runtime and installed profiles.

## Decisions

Share the supervisor's descriptor reader across the index and text metadata with separate limits. Check type and identity before reading and recheck after reading. Probe one byte beyond the observed size to reject growth without returning a prefix. Preserve only initial absence as optional.

## Risks / Trade-offs

Large legitimate configurations or packed refs can reduce cache hits. Uncached Git remains available.

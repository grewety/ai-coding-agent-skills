---
metadata_version: 1
artifact: design
change: trusted-host-path-upg-support-01map8q13n415qcp5953w5dm25
---

## Context

The standalone Codex link crosses release directories. npm can also set group write on the binary. A 0750 home admits its group.

## Goals / Non-Goals

Accept safe installations without trusting a group name or relaxing Windows, record or pin checks.

## Decisions

Carry directory evidence along the resolved path. Recompute it for symlink targets so a private link cannot confer trust outside its tree. Require sole primary and supplementary membership for exposed group writes and check traversable 0750 ancestors. Reject uncertain identity sources. Use per-call evidence to avoid stale decisions.

## Risks / Trade-offs

Conservative identity checks can reject legitimate managed accounts. Retain the existing 0755 route. Test synthetic databases and verify local discovery without launching Codex.

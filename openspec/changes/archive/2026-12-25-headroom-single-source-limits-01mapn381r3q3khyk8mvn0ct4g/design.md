---
metadata_version: 1
artifact: design
change: headroom-single-source-limits-01mapn381r3q3khyk8mvn0ct4g
---

## Context

Candidate checks read the worktree. Independent review measures regular Git blobs at the selected head. Installed packages travel without repository scripts.

## Goals / Non-Goals

Keep root instructions below 12,000 bytes and 150 lines, category and scripts instructions below 10,000 bytes each, every chain below 24,576 bytes and Delivery's entry point at most 16,000 bytes and under 300 lines. Keep shared rules and phase markers intact. Preserve executable contracts and existing script safety checks.

## Decisions

Use `scripts/limits.json` for repository thresholds and share measurement logic across the two inventories. Count every applicable ancestor, UTF-8 bytes and physical lines including an unterminated last line. Warn at the line ceiling and reject overflow. Keep compatibility files pointer-sized. Test the portable preflight against the registry because importing a repository path would break installed packages. Both packages selected by that probe qualify for the expanded allowance.

## Risks and verification

Missing context can hide safety requirements. Keep mandatory reading paths close to each decision, preserve the original command blocks and verify links and boundaries with targeted suites. Recheck build, strict validation, proposal identity and local candidate JSON against origin/main. Roll back the code, documentation and pins together if verification fails.

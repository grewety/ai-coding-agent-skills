---
metadata_version: 1
artifact: proposal
change: recursive-cleanup-cold-scan-speed-and-sast-guard-hardening-01m9jchj2qgrq5rpnavjbqrdzz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/631
---

## Why

Cold Windows worktrees can exceed the candidate gate's recursive cleanup scan headroom. The local filesystem sink check also misses raw callback reads in scripts exempt from the broader dynamic-path rule.

## What Changes

Validate canonical directories once while walking sources. Flag raw callback reads, reject additional invalid retry constants, and report only repository-relative filesystem diagnostics. Inject a scan clock for deterministic headroom tests.

## Capabilities

This candidate-gate change uses `skip_specs: true`.

## Impact

The existing candidate check and test inventory stay in use. The Driver owns local verification and the candidate commit. The Supervisor owns independent review and publication.

---
metadata_version: 1
artifact: proposal
change: ci-per-file-timing-telemetry-and-shard-tail-closure-01m9ahkv8sc80g2765mjyrr448
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/335
---

## Why

Wave 23 still had two Windows jobs and two macOS jobs above five minutes. Job totals cannot identify the files responsible. Candidate-gate diagnostics and the expired Claude OAuth message also need the corrections found in Wave 23 review.

## What Changes

- Emit measured per-file duration from explicit shard runs and keep CI job weights separate from fixture split estimates.
- Recalibrate Windows and macOS assignments against Wave 23 and separate the leading suites from its slow jobs.
- Report invalid delta projections once, resolve guide-relative test links, and scan matrix assertions with lexical awareness.
- Give operators a credential-free refresh command when Claude host OAuth has expired and align the Windows path specification with the existing supervisor contract.

The Driver owns local implementation, verification, commit, and handover. The Supervisor owns independent review and publication. The existing CI matrix and fixture coverage stay in effect.

## Capabilities

### Modified Capabilities

- `native-test-scheduling` records file durations and calibrates the job assignments.
- `worktree-readonly-review` documents expired OAuth remediation and Windows path thresholds.
- `openspec-integration` specifies candidate-gate projection, path, and matrix checks.

---
metadata_version: 1
artifact: proposal
change: wave-closeout-spec-code-drift-audit-01m9nq5y2gyb26jarm95v28pht
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/872
---

## Why

Closeout measures friction but can miss a shipped behavior that contradicts a current requirement.

## What Changes

Prepare scoped offline review requests, ingest cited findings and stage confirmed work through the existing Later writer.

## Capabilities

### Modified Capabilities

- `delivery-wiki` prepares and reconciles the audit.
- `release-train-supervision` owns independent review at closeout.

## Impact

Wiki CLI, Supervisor guidance, offline fixtures and delivery-operations distribution pins. No product edits or new runtime dependencies.

---
metadata_version: 1
artifact: proposal
change: openspec-delivery-script-headroom-and-integration-spec-trim-01m9ana0yspts0smbwh0snz4dv
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/341
---

## Why

Five Delivery scripts exceed 42,000 bytes. The OpenSpec integration spec also needs room for future requirements.

## What Changes

- Relocate pure helpers within the existing Delivery package and make CLI modules safe to import.
- Condense the integration spec through a delta that retains its requirements and scenarios.
- Release Delivery and its Claude bundle at 1.24.7 and synchronize their packaging and documentation.
- Keep the shared discovery and setup wrappers byte-identical by shipping their import guards in reviewer 0.38.7 and its Claude bundle 1.28.7.

## Capabilities

### Modified Capabilities

- `openspec-integration` records the smaller package and projected spec size targets while preserving delivery behavior.

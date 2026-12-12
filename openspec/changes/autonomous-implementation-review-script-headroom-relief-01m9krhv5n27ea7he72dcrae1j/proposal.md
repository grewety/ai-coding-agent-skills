---
metadata_version: 1
artifact: proposal
change: autonomous-implementation-review-script-headroom-relief-01m9krhv5n27ea7he72dcrae1j
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/741
---

## Why

Four reviewer scripts are within 600 bytes of the 41,500-byte project limit.
Bring each below 40,000 bytes to give future maintenance more room.

## What Changes

- Consolidate repeated validation and record construction in worker handoff,
  Direct-CLI adapters, review preflight and native reviewer supervision.
- Publish current version pins of 0.38.13 for the reviewer skill and 1.28.13
  for its Claude bundle across source, documentation and packaging assertions.

## Capabilities

The existing CLI, serialized evidence, adapter behavior and fail-closed
contracts continue to apply. This change uses `skip_specs: true`.

## Impact

The reviewer file inventory and shared delivery helpers stay fixed. Scope
covers the four scripts, release companions and local OpenSpec records.
The Driver owns local verification and the branch commit. Publication and
integration are outside this phase.

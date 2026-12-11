---
metadata_version: 1
artifact: proposal
change: openspec-integration-spec-headroom-relief-01m9ka5d7b9sx56838vd69zk3f
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/723
---
# OpenSpec integration spec headroom

## Why

The OpenSpec integration spec uses 32,344 of its 34,500-byte allowance. Tighten repeated wording so future changes have room to describe new requirements.

## What Changes

- Project the integration spec below 30,500 UTF-8 bytes through an OpenSpec delta.
- Preserve all 46 requirement headings, scenario headings and assertions, backticked literals, thresholds, cadences, and normative conditions and exceptions.

## Capabilities

### Modified Capabilities

- `openspec-integration` adopts a shorter statement of its existing contract.

## Impact

The delta is compatible with current delivery behavior and tooling. The phase brief authorizes local verification and a branch commit. Current specs, runtime code, skills, tests, documentation, and workflows are outside the edit scope. Publication and integration are outside this phase.

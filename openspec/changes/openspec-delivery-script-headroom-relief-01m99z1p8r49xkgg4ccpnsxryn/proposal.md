---
metadata_version: 1
artifact: proposal
change: openspec-delivery-script-headroom-relief-01m99z1p8r49xkgg4ccpnsxryn
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/311
---

## Why

Three OpenSpec delivery scripts are near the distribution limit. Restore room for routine maintenance while preserving delivery behavior and evidence custody.

## What Changes

- Move continuation, protected publication decisions, and spec promotion logic into existing delivery modules.
- Keep each of the three oversized scripts below 48,000 bytes and retain the existing package inventory.
- Update OpenSpec delivery and its Claude bundle to 1.24.4 and synchronize the version references.

## Capabilities

### Modified Capabilities

- `openspec-integration`: Preserve delivery interfaces and safeguards while restoring package headroom.

## Impact

The Driver owns local implementation, verification, commits, and the candidate handover. The Supervisor owns independent review and publication. Current specs, shared CI scripts, and other packages are outside this change.

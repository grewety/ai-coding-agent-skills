---
metadata_version: 1
artifact: proposal
change: openspec-delivery-script-headroom-relief-01m9kneqq969etz8rsp7yzmwme
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/735
---

## Why

The PR-fix lineage, change guard, and finish readiness scripts are within
1,200 bytes of the 42,000-byte delivery script ceiling. Recover space for
future maintenance while preserving their existing contracts.

## What Changes

- Reduce each of the three scripts to fewer than 40,000 bytes by sharing
  repeated validation and record construction.
- Release OpenSpec Delivery and its Claude development bundle at 1.24.16.
  Update the current version references and packaging assertions together.

## Capabilities

The existing CLI, custody, lineage, and finish-readiness contracts apply.
This refactor uses `skip_specs: true`.

## Impact

The delivery package and test inventories stay fixed. The authorized phase
ends with local verification and a clean commit on the change branch.

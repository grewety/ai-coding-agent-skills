---
metadata_version: 1
artifact: proposal
change: upstream-vault-rotation-and-recap-for-standard-upgrades-01m9psx9hk8ke4tkkyc98qsb5d
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/902
---

## Why

Operational vaults maintain local scripts to rotate sessions and close waves. Each release requires manual reconciliation.

## What Changes

Ship rotation, recap audits, online main CI checks and single-operator transitions. Add explicit adoption and managed replacement previews while preserving default upgrade safeguards.

## Capabilities

### Modified Capabilities

- delivery-wiki supports managed migration and wave operations.

## Impact

Wiki skill and npm CLI 1.21.0, delivery-operations bundle 1.28.0, starter inventory, documentation and offline tests.

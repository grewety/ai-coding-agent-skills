---
metadata_version: 1
artifact: proposal
change: agent-guided-local-env-onboarding-01m9e0wmvdgdnqm3p6bfcxjkpp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/466
---

## Why

Wiki operators need local evidence before approving agent routes and private bindings. [Issue #466](https://github.com/grewety/ai-coding-agent-skills/issues/466) defines the onboarding outcome.

## What Changes

- Add a versioned offline host probe and Configuration Overview Report.
- Document operator review and safe private-note refinement.
- Ship the new runtime in the standalone, starter and skills distributions with historical ownership support.

## Capabilities

### Modified Capabilities

- `delivery-wiki`: Local host discovery, guided private onboarding and configuration reporting.

## Impact

Affects the wiki runtime, starter and package inventories, documentation and tests. The probe reports local paths for private use and performs local observations only.

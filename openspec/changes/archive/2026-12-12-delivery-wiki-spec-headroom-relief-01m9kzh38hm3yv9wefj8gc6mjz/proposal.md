---
metadata_version: 1
artifact: proposal
change: delivery-wiki-spec-headroom-relief-01m9kzh38hm3yv9wefj8gc6mjz
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/762
---
# Relieve delivery wiki spec headroom

## Why

The current delivery wiki spec occupies 33,013 bytes. Reclaim at least 1,014 bytes so the projected spec sits strictly below 32,000 bytes.

## What Changes

- Shorten selected requirement and scenario prose through an OpenSpec delta.
- Preserve the current behavior, requirement and scenario identities, and scenario formatting.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` receives wording edits that preserve its existing contract.

## Impact

The scope is limited to the five change artifacts and local verification and commit. Runtime behavior, tooling, and published interfaces stay compatible. Publication and archival require separate authority.

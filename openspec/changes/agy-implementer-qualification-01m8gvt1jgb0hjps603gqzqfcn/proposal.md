---
metadata_version: 1
artifact: proposal
change: agy-implementer-qualification-01m8gvt1jgb0hjps603gqzqfcn
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/158
---
# Proposal

## Why

The exclusive worker runtime currently binds its implementer to Codex. An isolated agy route would provide another selectable implementer while preserving the runtime's custody and qualification guarantees.

## What Changes

- Add a fail-closed, single-worker agy implementer route with exact workspace, file allowlist, isolated session and original process settlement evidence. Keep Codex supported and the default.
- Require independently qualified runtime and exact role before live dispatch; synthetic fixtures do not qualify a host. Defer parallel fan-out and Pi; no concurrent overlapping allowlists are admitted.
- Update the runtime documentation, ownership contracts, marketplace version and packaging companions, and exercise positive and negative synthetic cases.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `exclusive-worker-runtime`: selectable agy implementer subject to the existing exclusive custody and qualification boundaries.

## Impact

The orchestration skill's implementer runtime, configuration and tests, its package metadata and companion documentation change. Existing Codex bindings and Direct-CLI reviewer proof remain compatible. This proposal grants no implementation, live pilot, publication, profile modification or GitHub write authority; those require their respective grants.

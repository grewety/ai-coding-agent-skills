---
metadata_version: 1
artifact: proposal
change: session-rotation-and-delivery-test-split-01marv2n5vyxz97b9ey3z1mecp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1048
---

## Why

The rotation entry point has 1,061 lines and 49,422 bytes. It exceeds the 900-line limit and leaves only 578 bytes before the hard byte limit. At 183,734 bytes, the main delivery operations suite blocks whole-file review when changed. Both problems affect safe maintenance of the same installed runtime.

## What Changes

- Extract terminal adapter logic into a sibling runtime module and ship it with every copy of session rotation. Preserve CLI and import compatibility, terminal custody and upgrade safety.
- Keep the existing test entry point and move related fixtures into independently scheduled suites. Preserve assertions, native matrix coverage and the existing candidate and review limits.
- Extend the exact workflow inventory and four-worker parity checks in `tests/workflow-hardening.test.mjs` and `tests/check-candidate.test.mjs`. Require the full `npm test` run before candidate readiness.
- Advance wiki-delivery-sync and @grewety/delivery-wiki from 1.39.0 to 1.39.1 and the delivery-operations bundle from 1.48.0 to 1.48.1. Synchronize inventories, tests and guidance.

## Capabilities

### Modified Capabilities

- `delivery-wiki` extends the portable runtime and upgrade guarantees to the rotation adapter.

## Impact

Scope covers the wiki runtime, delivery operations tests, shard configuration and the companions listed in the design. Existing vaults keep their data and supported upgrade paths. No new adapter, host dependency, privilege, CLI option or review policy is introduced.

Phase 1 ends at an uncommitted validated draft for Supervisor charter-v1 review. Freeze, approval and bounded execution require separate evidence and authority. No remote writes, paid review, live terminal operations, installation, publication or finish are authorized here.

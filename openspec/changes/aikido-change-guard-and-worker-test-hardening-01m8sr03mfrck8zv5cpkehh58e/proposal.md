---
metadata_version: 1
artifact: proposal
change: aikido-change-guard-and-worker-test-hardening-01m8sr03mfrck8zv5cpkehh58e
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/143
---
# Proposal

## Why

Ignored dependency overrides can contaminate shared verification, while contributor-controlled planning inventories can exhaust resources before guards reject them. A timing-sensitive bounded-worker test also flakes under CI load.

## What Changes

- Harden the change guard's relevant cleanliness checks against unapproved ignored executable and dependency inputs, including local dependency overrides.
- Bound contributor-controlled planning inventory file counts and bytes before costly reads, rejecting incomplete or oversized inputs.
- Make the bounded-worker teardown grace test deterministic or tolerant of CI scheduling without weakening its natural-quiescence and refusal assertions.
- Add focused deterministic regression coverage and verify the existing security and package limits.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration`: make ignored-input and bounded planning inventory enforcement explicit for affected guard paths.

## Impact

The change affects the delivery change guard and its regression tests, plus the bounded-worker test. It preserves Linux, macOS and Windows behavior; rejects unapproved inputs that previously passed; and does not change terminal adapters or the publishing workflow. Static inspection and deterministic unit mocks are the only SAST and resource-bound verification methods; no active exploit or race PoC is authorized. This draft grants no implementation, commit, publication or integration authority. Issue 143 is supplied by the operator; remote readback is pending.

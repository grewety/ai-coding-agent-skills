---
metadata_version: 1
artifact: proposal
change: pre-review-candidate-self-gate-01m993ak0h7p8hvx9bcp13gzar
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/278
---

## Why

Drivers need a single fast local command to catch mechanical regressions before spending a review reservation or opening a pull request.

## What Changes

- Add a read-only candidate gate with package headroom, version pins, dependency integrity, export preflight, strict OpenSpec validation, distribution build, and opt-in Hermes parity.
- Document when Drivers run the gate and how to interpret failures, warnings, and skipped checks.

## Capabilities

### Modified Capabilities

- `delivery-preflight-automation` gains a single local candidate gate.

## Impact

The command runs against the repository and an existing local Git base. Generated output stays in disposable OS scratch space.

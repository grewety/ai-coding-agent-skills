---
metadata_version: 1
artifact: proposal
change: onlyroutes-and-token-qualification-alignment-01m9ttgeh13pwa526d8e1jz7wx
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/978
---

## Why

OpenSpec 2.4.1 reports committed Windsurf routes as legacy artifacts. A blanket stop blocks read-only checks even when the inventory is verified. Reviewers also need to distinguish host authentication from token admission.

## What Changes

Align the Driver guidance with the Supervisor readiness probe and document the separate Supervisor OAuth route. Ship delivery and its core bundle at 1.29.2 with regression checks.

## Capabilities

### Modified Capabilities

- `openspec-integration` specifies the boundaries for readiness and review.

## Impact

Existing setup, runtime qualification and frozen plans stay unchanged. Local implementation and verification only. No cleanup, review launch or publication.

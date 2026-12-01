---
metadata_version: 1
artifact: proposal
change: wave-planner-and-zero-prompt-dispatch-01m8rcp6dqjpyb0byb8hshr1xb
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/149
---

# Proposal

## Why

Selecting safe parallel work currently requires manual comparison of briefs and dependencies. A deterministic read-only recommendation makes the next decision easier while retaining operator control.

## What Changes

- Add a read-only wiki wave planner for open next briefs and separately reported promotable wiki observations, with deterministic recommendations and explicit blockers.
- Teach the Supervisor to present a numbered wave Decision Card when asked to plan or resuming with no active briefs. A single digit selects a recommendation; dispatch remains subject to confirmation and existing phase authority.
- Preserve existing commands and static reference prompts. Do not automatically launch Drivers or change briefs, Git, or issues.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki`: deterministic, read-only wave planning and explanation.
- `release-train-supervision`: operator-directed wave decision and existing dispatch safeguards.

## Impact

Changes affect the two delivery-operations packages, their tests, marketplace version and distribution companions, and the delivery guides. Existing consumers remain compatible; incomplete metadata fails closed. Planning approval and implementation, publication and deployment authority remain separate.

---
metadata_version: 1
artifact: proposal
change: intent-driven-adr-schema-support-01m8k0ta6123fgh24asbwhad3p
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/159
---
# Proposal

## Why

Downstream projects using intent-driven OpenSpec need ADRs and design evidence to participate in the same frozen planning and review boundaries as existing plans. Portable guidance is also needed to make architecture decisions and state behavior readable without imposing a particular toolchain.

## What Changes

- Support the downstream `intent-driven` lifecycle, including ADR inventory, digest, approach review, execution and finish, while preserving existing schema behavior.
- Stage ADRs inside the change before freeze; enforce accepted ADR immutability and validate supersession when materializing decisions after approval.
- Detect interactive-only proposal rules for unattended planning and provide portable, attributed ADR, Mermaid C4, state projection and counterexample replay guidance.
- Add synthetic coverage and synchronize package, marketplace and operator documentation.

## Capabilities

### New Capabilities

- `intent-driven-adr`: Downstream intent-driven planning, ADR custody and portable design guidance.

### Modified Capabilities

None. Existing delivery boundaries remain applicable.

## Impact

Delivery and its shared planning/review inventory, tests, distribution metadata and current documentation are affected. This repository remains `spec-driven`; existing frozen plans retain their pinned behavior. No `openspec-git-discipline`, Java, TLC, network-downloading mise, Gherkin extractor, TDD package, council or glossary sidecars are added. Installed skills and their user state remain read-only. Planning, approval, execution and publication remain separately authorized.

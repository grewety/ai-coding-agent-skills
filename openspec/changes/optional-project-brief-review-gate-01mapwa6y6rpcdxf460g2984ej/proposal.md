---
metadata_version: 1
artifact: proposal
change: optional-project-brief-review-gate-01mapwa6y6rpcdxf460g2984ej
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1028
---

## Why

Projects that require a checklist review before scheduling work need to tell whether a reviewer saw the current brief. Editing scope or prerequisites after review can change the risk of a wave.

## What Changes

- Allow each project to require dated approval of a specific brief digest and point to a local rubric.
- Provide a read-only digest command and consistent review diagnostics during promotion, planning, validation and backlog audits.
- Preserve operator-owned notes and compatibility with earlier starter inventories.

## Capabilities

### New Capabilities

- `project-brief-review-gate` covers optional project review policy and content-bound eligibility.

### Modified Capabilities

None.

## Impact

The wiki runtime, starter inventory, CLI package, Supervisor guidance, delivery bundle, operator guides and fixture suites change together. Existing projects keep their current behavior unless configured.

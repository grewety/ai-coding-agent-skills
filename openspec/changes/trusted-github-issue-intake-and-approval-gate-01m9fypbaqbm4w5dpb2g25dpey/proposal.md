---
metadata_version: 1
artifact: proposal
change: trusted-github-issue-intake-and-approval-gate-01m9fypbaqbm4w5dpb2g25dpey
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/510
---

## Why

Public GitHub issue intake needs maintainer authorization, source revision
binding and enough detail for a wiki operator to assess the work.

## What Changes

- Add offline replay and live read-only public GitHub intake.
- Check pinned maintainer accounts, approvals, holds, issue revisions and
  actionability before allowing issue-backed briefs into Next or wave planning.
- Create bounded brief skeletons, preserve existing notes and report closure.
- Add wiki schema checks, migration compatibility and fixture verification.

## Capabilities

### Modified Capabilities

- `delivery-wiki` adds gated GitHub issue intake and approval readback.

## Impact

The wiki skill, starter runtime, package inventories and operator guide
change together. Existing briefs without an issue hash retain their workflow.
This phase authorizes local implementation, verification and one local
commit. GitHub writes, integration and release remain separate phases.

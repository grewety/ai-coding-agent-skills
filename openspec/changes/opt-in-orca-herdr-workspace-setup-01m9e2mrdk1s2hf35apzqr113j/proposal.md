---
metadata_version: 1
artifact: proposal
change: opt-in-orca-herdr-workspace-setup-01m9e2mrdk1s2hf35apzqr113j
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/469
---

## Why

Operators using Orca or Herdr need to see how their workspaces fit the vault's
private bindings and each product's OpenSpec worktree lifecycle.

## What Changes

- Extend the version 1 environment inventory and overview with local runtime
  observations, worktree ownership and toolchain hints.
- Guide opt-in setup for the wiki primary checkout and each product repository.
- Update distribution versions, documentation and offline tests together.

## Capabilities

### Modified Capabilities

- `delivery-wiki`: Read-only workspace reporting and opt-in onboarding.

## Impact

The wiki skill, starter CLI, npm distribution and optional Claude bundle gain
workspace guidance. Registration, host configuration and product edits each
require separate confirmation.

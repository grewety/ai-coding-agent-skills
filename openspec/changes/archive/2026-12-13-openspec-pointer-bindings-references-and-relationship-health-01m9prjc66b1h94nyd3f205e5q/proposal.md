---
metadata_version: 1
artifact: proposal
change: openspec-pointer-bindings-references-and-relationship-health-01m9prjc66b1h94nyd3f205e5q
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/889
---
# OpenSpec store relationships in the delivery wiki

## Why

A project can delegate planning through its OpenSpec configuration. The wiki currently looks only at vault declarations and can miss the planning checkout.

## What Changes

Resolve shared and dedicated pointers, check governing references locally and report CLI compatibility. Retain ordinary in-repo and vault-only external bindings. Exclude cloning, worktree propagation and changes to Supervisor behavior.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` gains pointer resolution and offline relationship diagnostics.

## Impact

The Driver may update the wiki runtime, tests, onboarding and package versions and commit locally. Independent review, publication, integration and archive remain with the Supervisor.

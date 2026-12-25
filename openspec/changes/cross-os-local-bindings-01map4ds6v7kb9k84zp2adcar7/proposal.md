---
metadata_version: 1
artifact: proposal
change: cross-os-local-bindings-01map4ds6v7kb9k84zp2adcar7
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1003
---

# Proposal

## Why

Switching between Windows and WSL2 currently requires editing the private vault note whenever the same checkout has different native paths.

## What Changes

Allow optional win32, linux and darwin suffixes for repository and store roots. Keep single paths as defaults in block YAML and canonical JSON. Document and test selection without translating paths or rewriting notes.

## Capabilities

### Modified Capabilities

- delivery-wiki — Resolve private roots for the running platform.

## Impact

Update the wiki runtime, starter, CLI and bundle pins. Authority covers local edits, verification and commits only. Issue creation and publication remain pending.

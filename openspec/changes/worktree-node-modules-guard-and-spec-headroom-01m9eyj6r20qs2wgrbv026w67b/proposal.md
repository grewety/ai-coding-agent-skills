---
metadata_version: 1
artifact: proposal
change: worktree-node-modules-guard-and-spec-headroom-01m9eyj6r20qs2wgrbv026w67b
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/490
---

## Why

The worktree helper can share incomplete primary dependencies, then refuse to
retire an independent local copy when the primary installation changes. Two
delivery specs also have little room for new requirements.

## What Changes

- Check installed runtime-dependency manifests before linking or copying dependencies.
- Permit verified copied-dependency cleanup with an empty or absent primary installation.
- Tighten the prose in two existing specs while keeping every requirement and scenario.

## Capabilities

### Modified Capabilities

- `release-train-supervision`
- `delivery-wiki`

## Impact

The lifecycle helper and its offline fixtures change. The two spec deltas apply
at archive.

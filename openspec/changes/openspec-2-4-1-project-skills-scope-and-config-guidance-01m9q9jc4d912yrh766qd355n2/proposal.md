---
metadata_version: 1
artifact: proposal
change: openspec-2-4-1-project-skills-scope-and-config-guidance-01m9q9jc4d912yrh766qd355n2
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/905
---

## Why

OpenSpec 2.4.1 lets teams commit skill placement. A store pointer can contain local settings while the store owns execution guidance. Operators also need to know when updating would overwrite global edits.

## What Changes

Validate project settings, report scope and effective operations offline, flag misplaced guidance and document safe update decisions. Keep the 2.4.0 CLI floor and Node 22.20.0+.

## Capabilities

### Modified Capabilities

- `delivery-wiki` reports placement and effective guidance across store boundaries.
- `openspec-integration` validates structured settings and protects edited skills.
- `release-train-supervision` stops unsafe unattended updates.

## Impact

Wiki runtime and CLI, Supervisor, Delivery, their bundles, metadata checks, guides and offline fixtures change together. No installed profiles, site builders or additional harnesses change.

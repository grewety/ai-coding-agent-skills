---
metadata_version: 1
artifact: proposal
change: air-top4-33kb-pure-helper-split-01m9nh0jg3sz32fv6s9rp7p3a1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/858
---

## Why

Four review scripts exceed 33,500 bytes. Moving pure checks into an existing parser module gives each script room for maintenance without expanding the package.

## What Changes

- Separate request validation, export checks, parent bindings and replay summaries from I/O.
- Preserve the original imports for callers and exercise accepted and rejected inputs directly.
- Ship autonomous-implementation-review 0.38.21 in autonomous-orchestration 1.28.21.

## Capabilities

No capability changes. Existing handoff and review contracts remain in force.

## Impact

The package retains 44 files. The change affects AIR scripts, distribution metadata, guides and tests. Shared delivery helpers and current specs stay unchanged.

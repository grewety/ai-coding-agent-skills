---
metadata_version: 1
artifact: proposal
change: issue-intake-label-snapshot-and-admission-pin-hardening-01m9gc64y47dh82dd4qgjzdf24
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/523
---

## Why

Live intake can miss a label change during issue reads. Promotion and wave
selection can also accept a brief with a reserved intake slug and no source
pin.

## What Changes

- Verify complete label snapshots during live reads while tolerating
  comment-only update timestamps.
- Reject unpinned briefs with reserved intake slugs and preserve manual brief
  admission.
- Cover both corrections with synthetic regressions and update the wiki and
  delivery operations patch versions.

## Capabilities

`scope_specs: none`. These corrections add no capability spec deltas.

## Impact

The local candidate covers wiki intake, admission, release companions and
verification. Subsequent review and delivery remain with the Supervisor.

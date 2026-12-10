---
metadata_version: 1
artifact: proposal
change: candidate-static-scope-lint-and-script-cap-gate-01m9gc64syeh83r3y0gy0v48kg
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/518
---

## Why

The candidate gate allowed a dangling `evidenceOption` reference after a wiki
script extraction. Hosted CI caught it after publication. The packaging test
also allowed wiki scripts to exceed their documented byte caps.

## What Changes

- Check every packaged skill `.mjs` script for undeclared identifiers during
  local candidate verification and report the first failure with its location.
- Verify scope handling with synthetic fixtures and require a clean scan of the
  live inventory in under 500 ms.
- Assert the 37,500-byte cap for `wiki.mjs` and the 38,500-byte cap for other
  packaged wiki scripts. Retain the 41,500-byte reviewer cap.

## Capabilities

`scope_specs: none`. These local verification changes require no capability
spec deltas.

## Impact

Candidate JSON gains a `script_static_scope` check. The change uses the
existing test inventory and dependency set. Packaged skill sources, current
specs, and CI workflows are outside scope. The Supervisor decision authorizes
local verification and one commit. Publication and integration are separate phases.

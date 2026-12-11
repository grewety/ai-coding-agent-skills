---
metadata_version: 1
artifact: proposal
change: check-candidate-matrix-parity-extraction-and-primitive-shape-tests-01m9hraw9x297n4qqtg3v0y5gj
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/568
---

## Why

The local candidate gate is 134 bytes below its 45,500-byte soft target.
PR #565 also left number, string, and boolean inputs uncovered in the tests
for malformed top-level fixture manifests.

## What Changes

- Extract matrix parity and its shared tokenization helpers so
  `scripts/check-candidate.mjs` falls below 40,500 bytes. Keep its existing
  `checkMatrixParity(repo, { fail })` export and diagnostics.
- Check that both fixture manifests reject top-level `42`, `"text"`, and
  `true` with the exact file-specific JSON object diagnostic.

## Impact

The change preserves matrix validation behavior, CI configuration, the test
file inventory, and runtime dependencies. The existing specifications cover
the behavior, so the change uses `skip_specs: true`.

---
metadata_version: 1
artifact: design
change: openspec-delivery-script-headroom-and-skill-char-guard-01m9k87tbfhzfj7mxnmbk9bkye
---

## Approach

Share local CLI routing, validation and response construction where paths have
the same contract. In protected finish, consolidate repeated gate and evidence
checks while preserving each caller's inputs, diagnostic and check order. Keep
the refactors in the existing scripts and use the existing packaging test for
the reviewer character limit.

## Verification

Run the phase brief's eleven-file test shard, strict OpenSpec validation,
issue-linked metadata validation, the distribution build and the candidate
gate against `origin/main`. Require zero candidate failures, warnings and
headroom alerts, and measure both scripts directly from their file bytes.

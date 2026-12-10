---
metadata_version: 1
artifact: proposal
change: record-io-sast-audit-and-containment-verification-01m9fypbewed3cjj5xrqdpdg3x
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/358
---

## Why

Issue #358 flags filesystem access in the Supervisor record helper. The same
helper ships with wiki delivery sync. Both copies need an auditable account of
their filesystem guards and regression tests for the containment contract.

## What Changes

- Validate read limits before metadata access and verify canonical parent
  directories before inspecting recovery targets or their staging links.
- Require a distinct, same-directory staging link and verify its identity and
  link count before removing it. Reject noncanonical update targets.
- Exercise record I/O, recovery, and private directory custody with deterministic
  fixtures for Windows and POSIX. Keep the helper copies byte-identical.
- Update the Supervisor to 1.14.2, wiki delivery sync and its npm package to
  1.16.2, and the delivery-operations bundle to 1.23.2.

## Capabilities

The phase brief declares `scope_specs: none`. The change strengthens the
existing containment contract while preserving public helper signatures and
the wiki CLI. OpenSpec records this scope with `skip_specs: true`.

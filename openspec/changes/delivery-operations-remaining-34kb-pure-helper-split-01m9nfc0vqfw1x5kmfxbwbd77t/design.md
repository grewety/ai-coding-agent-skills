---
metadata_version: 1
artifact: design
change: delivery-operations-remaining-34kb-pure-helper-split-01m9nfc0vqfw1x5kmfxbwbd77t
---

## Context

Both packages ship complete module inventories. Additional files would change the installed runtime.

## Goals / Non-Goals

Keep each source and destination below 33,500 bytes. Preserve existing exports, shared record I/O, filesystem ownership and process boundaries. Exclude test infrastructure and other skill packages.

## Decisions

Use wiki-briefs for project bindings and worktree selection and wiki-runtime for setup suggestions and ownership parsing. Use decision-gate-bridge for request parsing and deadline arithmetic and driver-prompt for Core prompt admission and completion checks. Keep private directory checks in the Windows runner.

## Risks / Trade-offs

Moving helpers can introduce import cycles or lose CLI bindings. Import destinations directly, compare function identity, test rejected inputs and run the packaged workflows. Check added lines for new sinks and verify both inventories.

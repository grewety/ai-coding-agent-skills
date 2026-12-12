---
metadata_version: 1
artifact: design
change: wiki-delivery-sync-top-scripts-pure-helper-split-01m9nabn3xebkh50hc3m7kp69a
---

## Context

The same scripts ship in vaults, starter archives and the CLI. A new runtime file would require another ownership inventory.

## Goals / Non-Goals

Keep each source and destination below 34,000 bytes. Preserve validation order, error messages and filesystem and process ownership. Exclude new commands, changes to current specs and publication.

## Decisions

- Group claim and Git evidence parsing in wiki-publication-evidence. Supply existing private storage and Git functions through the ledger so evidence code needs no import back to lib.
- Keep baseline and inventory validation with scaffold paths. Keep vault document checks in wiki-runtime and scope parsing in wiki-briefs.
- Re-export helpers from their original modules. Exercise both entry points and verify imports independently.

## Risks / Trade-offs

Moving checks can change rejection paths or create initialization cycles. Compare dependency edges, verify module loading, run the focused suites and inspect added lines for I/O calls.

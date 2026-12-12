---
metadata_version: 1
artifact: design
change: reviewer-remaining-monoliths-split-and-w111-polish-01m9n4gdt844jsy79ra7bge1nx
---

## Context

The last package slot is reserved. Shared Delivery scripts must remain byte-identical.

## Decisions

Keep file custody, repository identity and bounded Git reads together in implementer state. Review schemas supply common limits and export screening. Input construction can then run without importing preflight or the candidate command.

Keep terminal qualification records with interaction state. Preflight checks policy, host configuration, qualifications and replay using injected capture reads. Receipts own packet sizing and legacy reconstruction. Existing entrypoints re-export the same bindings.

## Risks and verification

Moving validators could change rejection order or leave a stale binding. Exercise successful and rejected inputs directly, verify the import graph and run the reviewer and packaging shard. Check the build, strict OpenSpec validation, issue metadata and candidate headroom before committing.

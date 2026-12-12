---
metadata_version: 1
artifact: design
change: reviewer-top-monoliths-pure-helper-split-01m9n36g1868e67d6jg9mmzgab
---

## Context

The reviewer ships 44 of 45 allowed files. Shared delivery helpers must stay identical across packages.

## Decisions

Keep Git, ledger writes and process launch in their existing callers. Place pure Git evidence checks with the supervisor’s diff helpers, reservation checks in review schemas and runtime binding checks with reviewer adapters. Re-export existing entrypoints to preserve function identity. Keep each source and destination below 35,000 bytes.

## Risks and verification

Preserve validation order, diagnostics, packet limits and settlement fallback. Check both import paths and run the scoped reviewer, packaging, documentation, OpenSpec, build and candidate gates. Revert the local change as a unit if compatibility fails. Independent review and publication remain with the Supervisor.

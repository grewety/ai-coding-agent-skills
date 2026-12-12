---
metadata_version: 1
artifact: design
change: delivery-monolith-pure-helper-split-01m9mxgffa8qe5tbndvh9bphzj
---

## Context

The CLI, protected finish and preflight combine evidence collection with decisions on already collected data.

## Decisions

Keep Git, filesystem, role and harness operations in the existing callers. Pass observations to delivery-evaluation for review and checkpoint checks. Keep approval summaries, task parsing and companion comparisons in operator-planning. Preserve public entrypoints and task parser identity.

## Risks and verification

Moving a check across a read could change failure order or admit stale evidence. Preserve read order and exercise mismatches, replay and package inventories in the scoped suites. Revert the local change as a unit if parity fails.

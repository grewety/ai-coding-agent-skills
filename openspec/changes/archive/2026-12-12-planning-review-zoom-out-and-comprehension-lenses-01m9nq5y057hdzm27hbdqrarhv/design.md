---
metadata_version: 1
artifact: design
change: planning-review-zoom-out-and-comprehension-lenses-01m9nq5y057hdzm27hbdqrarhv
---

## Context

Direct-CLI replay reconstructs the prompt to check the retained invocation digest. An unconditional edit would break that check.

## Decisions

- Add two short sections to the existing approach prompt. A second packet would consume another reservation without evidence of better coverage.
- Record `planningRubric` on new Direct-CLI approach launches. Omission selects the original bytes during replay. Reject unknown versions and candidate markers. Keep the receipt, verdict, session binding and fingerprint algorithm unchanged.
- Use the existing charter severity rules. Retain advisory items for the operator at finish. Credit the Elephant-Goldfish Model beside the guidance.

## Verification and boundaries

Exercise both prompt versions and receipt parsing offline. Run the scoped test shard, strict OpenSpec validation, issue validation, build and candidate checks. Preserve existing budgets and package limits. The Supervisor owns independent review and any remote work.

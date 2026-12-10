---
metadata_version: 1
artifact: design
change: heartbeat-clock-skew-and-refinery-polish-01m9eq76vy4e76kfdb0ntva2mp
---

## Decisions

- Validate observation timestamps against the host clock plus the same skew window as portfolio ledgers. Apply that window to live signal selection and keep the explicit replay cutoff exact. Heartbeat governance still considers current pending records during replay.
- Require a fetch strictly after merge admission for a repeat rebase, then clear the previous gates and admission. Record optional operator identity on valid pre-merge abandonments. After merge is recorded, release requires green integrated main CI.
- Include the optional pinning flag in normalized grant hashes when supplied. A grant that enables it requires an explicit absolute decision root and a valid change ID. Callers can also require the root or change ID independently. Scoped claims honor the latest project resolution and the latest resolution for their change.

## Verification

Use offline fixtures for the clock boundary, replay behavior, merge and abandonment custody, and decision scope. Run the operations, packaging, bootstrap, release-note and documentation suites, both OpenSpec validators, the distribution build and the pinned-base candidate gate.

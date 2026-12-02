---
metadata_version: 1
artifact: design
change: continuous-wave-train-and-self-improvement-miner-01m8tb5x98ak8bzm1y4j6aq6s3
---

# Design

## Context

The current planner compares overlap and selects a safe maximal wave; its Supervisor requires an explicit decision and separately held phase grants. The wiki CLI script is 52,364 bytes, near the 55,000-byte limit. The two packages currently have 20 and 9 files, and the current capability specs are 17,935 and 13,000 bytes respectively.

## Goals / Non-Goals

Preserve existing safety and manual workflows while supporting a separately authorized bounded train and evidence-based improvements. Do not edit the sibling Driver's exclusive paths, make governance changes provisionally, launch paid work, publish, or modify installed profiles.

## Decisions

- Keep overlap, dependency and maximality checks authoritative, adding improvement priority as a deterministic selection preference and reporting collision decoupling as advice. A greedy priority-only algorithm could lose a safe maximal wave.
- Separate read-only mining from explicitly requested writes; retain provenance and distinguish missing evidence from zero events. Keep operational hints advisory and hard-governance observations human-required. A governance stop remains a stop even though a prospective governance observation alone need not halt safe work.
- Define a finite grant with immutable bounds, expiry, remaining waves, revocation and an explicit pause path. Recheck live authority, caps, safe scope, CI/security and adapter qualification immediately before each launch. No grant means no automatic successor; manual behavior remains subject to existing policy.
- After revalidation and before dispatch, atomically acquire an exclusive durable claim on one remaining wave. A claim permits at most one successor. Reconcile any uncertain launch, including a lost adapter acknowledgement, before another dispatch; never infer that a missing acknowledgement means no launch occurred. The promotion flag controls whether eligible operational candidates stay in the later lane for manual promotion or can be promoted automatically under all unchanged governance gates.
- Rotate via fresh Herdr, Orca or Antigravity conversations, never carrying the old conversation as authority. A compact versioned handover carries identities, bounded state, provenance and provisional hints; independently reconcile it against live Git, grants and evidence. Test both terminal adapters deterministically and perform a live Orca probe only when available and separately authorized.
- Put new logic in package-relative modules to preserve the 55,000-byte script ceiling and 50-file package ceiling; specs stay below 45,000 bytes. Explicit scope suppresses prose inference only, not validation of declared paths. Match generic environment-variable examples narrowly while retaining concrete private-path detection.

## Risks / Trade-offs

- Stale handover or grants could launch unsafe work → revalidate immediately and fail closed on missing or contradictory evidence.
- Friction logs may contain private data or misleading interpretations → emit scoped evidence references and bounded classifications, never secrets or automatic policy changes.
- Parallel shared companions may conflict → coordinate with the sibling and reconcile final integrated content; do not touch its exclusive paths.

## Migration Plan

Preserve existing behavior when no train grant exists. Introduce optional fields and commands with deterministic fixtures, synchronize documented inventories and package versions, and validate current specs and packaging before integration. Disabling the optional train restores manual coordination; retained evidence is not discarded.

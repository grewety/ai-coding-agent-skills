---
metadata_version: 1
artifact: design
change: direct-driver-autopilot-zero-cost-closure-and-headroom-01m8pnzyp4eag523gd89mnyt4n
---

# Design

## Context

The integrated parent selects propose-to-freeze, independent charter review, exact candidate custody and an optional exclusive runtime. The brief proposes changing the policy only for later plans; working-tree policy cannot authorize this change. `finish-readiness.mjs` delegates direct-edit custody replay to `protected-finish.mjs`, and receipt replay uses the same custody path. Review launch and receipt checks are separately bounded. See the proposal for motivation.

## Goals / Non-Goals

**Goals:** Preserve verifiable custody while reducing routine handoffs, restore durable package and specification headroom, and keep historical evidence readable.

**Non-Goals:** Grant remote publication, change existing approved plans, remove exclusive worker isolation, modify installed profiles, or touch the dispatch's Driver 2 exclusive paths.

## Decisions

1. Make direct Driver editing the default under a future adopting parent, while retaining one Git and task writer and read-only independently contained review. The exclusive sub-worker path remains explicitly selectable with its existing qualification and settlement. Retaining ambiguous role synonyms was rejected because it obscures writer authority.
2. Seal the brief and validate the content-bound Goal Contract before issuing the existing separate local approval and grant. Restrict mechanical companions to declared paths and verifiable version, count or DOX changes, only when affected skills are in scope; reject substantive or unrelated edits. Scan exact version and inventory assertions before freeze. A blanket path exemption would allow unauthorized changes.
3. Use a deterministic closure only after verifying archive-only tree differences, byte-identical relocated planning inputs, receipt lineage and exact closure gates. Any extra change requires independent code review. Preserve legacy receipt replay. Classify public triggers as standing zero-cost only after verified repository visibility and actual configured event/check inventory under finish authority; unknown visibility or cost fails closed.
4. For rebases, retain the original review identity and prove ancestry and patch equivalence with range-diff, then capture gates at the exact successor. Permit at most one independently reviewed targeted companion delta if the only differences are authorized mechanical union merges; otherwise require fresh full review. Never reinterpret old gate or receipt hashes as successor evidence.
5. Pin both primary and fallback reviewer identities and classify only the specified verified upstream failures as eligible for fallback. Reserve worst-case cost before launch and verify each receipt against the actually executed pinned tuple. Native-home uses the approved private home without exposing it in packets; API-key configurations retain their existing contract. Treat inability to run commands in the read-only reviewer as a declared containment boundary, not a missing packet.
6. Move cohesive requirements with all scenarios into the two named specs and verify a before/after requirement inventory and semantic preservation. Extract helpers only into existing sibling modules; retain public interfaces and byte-identical shared policy copies. Enforce the requested byte and file ceilings by tests. This avoids adding files to packages already near their inventory limit.
7. Gate capture accepts the four repository-relative commands in the dispatch; private-host scanner commands run separately with retained baseline and candidate reports. Synchronize version, package and documentation assertions in the same change. Alternative host-absolute gate commands would leak private paths into durable evidence.

## Risks / Trade-offs

- Overbroad companion or rebase classification could bypass review → verify exact paths and hunks, fail closed on uncertainty and independently review eligible changes.
- Record-only proof could overlook hidden non-archive changes → inspect complete tree differences and verify relocation, lineage and receipt offline.
- Splitting requirements could lose scenarios → retain a mechanical inventory and compare every moved requirement and scenario before and after.
- Fallback could exceed budget or accept the wrong model → reserve per-packet worst case, pin both tuples, and replay actual model identity.

## Migration Plan

Implement and verify locally under the separately approved plan and grant; keep the introducing change on its inherited policy. Integrate and publish only under separate finish authority. Existing plans and receipt versions remain replayable; rollback restores the prior policy and interfaces without rewriting historical records.

---
metadata_version: 1
artifact: design
change: parallel-gates-and-incremental-review-speedup-01m8hr9dsxmnrvz3ate0esbq6p
---
# Design

## Context

The current runner is `tests/test-shards.mjs`, not the brief's assumed `scripts/run-tests.mjs`. Delivery already seals gate evidence and proves task completion; orchestration already schedules packet sessions, reserves spend and replays receipts. The integrated receipt specification deliberately rejects verdict-prefixed preamble lines, so this change explicitly updates that contract. See the proposal and deltas for the outcome.

## Goals / Non-Goals

**Goals:** Preserve verifiable exact lineage while reducing elapsed time, provide deterministic operator entry points, and measure the complete test suite against a comparable baseline.

**Non-Goals:** Change protected GitHub checks, native task ownership, installed profiles, older frozen approvals, Level 2 proof, or external run authority. No performance claim is made without measured evidence.

## Decisions

1. **Independent snapshots and one bundle.** Capture the declared full gate set at a single Git SHA in separate disposable trees and scratch resources; record each argv, environment identity, timestamps, exit and output seal, then validate all results before sealing the bundle. No shared mutable build, test or scan output is accepted. When isolation or identity is uncertain, run the complete sequential route; never turn a failed result into a pass. This costs temporary space but avoids treating parallel processes as independent merely because they were launched together.
2. **Narrow task child.** Reuse the existing task-completion proof over the direct parent and child, verify the parent full bundle and run the declared child checks on the child. Preserve both identities and gate provenance through acceptance and finish. A code-bearing or otherwise unproved child receives full gates. This is narrower than inferring equivalence from a file name or a plan digest.
3. **Packet evidence is immutable.** Retain successful original packet evidence; retry only a classified framing failure after all sessions settle, with a new admission and fresh session under the same exact export, head, host pin and assignment. Replay the complete assembled set offline. An ambiguous failure or altered input falls back to full review. Parser changes apply prospectively and retain the original replay semantics for previously sealed runs. A preamble verdict is prose only; unique markers and the final five-line frame remain mandatory.
4. **Local fix delta with parent findings.** Verify one direct child, at most three changed files, one or two low-severity findings and complete impacted postimages in a single packet. Bind disposition and parent review, independently review the child and require zero outstanding findings or waivers. If any predicate fails use full review. Keep existing protected PR-fix lineage distinct; do not treat this local path as a GitHub check or a substitute for exact-child gates.
5. **Bound concurrency by qualified host.** Consider defaults of three through five only for exact host configurations that prove containment, rate limits and budget reservation; preserve qualified lower configurations and legacy pinned settings. A higher integer alone is not qualification.
6. **Composite commands preserve authority.** Expose gate-capture, pr-watch and finish-preflight as deterministic CLI operations composed from existing guards and readbacks, with argument validation, finite waits and structured outputs. They do not create authority or automatically publish, merge, retry external actions, or alter tasks.
7. **Measure before credit.** Profile the top five slow files and compare the full baseline and candidate on a comparable runner, keeping serial and parallel inventories and all assertions. Parallelize only demonstrably independent tests with isolated fixtures and bounded scheduling. Accept the performance target only at a reduction of at least 40%; a faster partial suite is not evidence.

## Risks / Trade-offs

- Shared resources or excessive concurrency can create flaky tests and false evidence → isolate resources, bound processes and test contention/failure paths.
- Reusing review evidence can hide drift or findings → bind every original and replacement packet and refuse uncertain lineage, incomplete coverage or waivers.
- Parallel gate logs can be incomplete on interruption → settle processes, retain failures and require every sealed result before acceptance.
- Changes to shared portable interfaces can diverge between packages → preserve mirrored modules, update affected package versions, documentation and executable compatibility tests together.
- The speed target may be unachievable on a comparable runner → retain measurements and stop rather than weaken coverage or claim success.

## Migration Plan

Apply changes prospectively under the adopting integrated policy, preserving old verifier and sealed records. Update package and operator documentation and versions with implementation. Reversion returns new runs to the full existing sequential and review routes; do not rewrite prior evidence. Publication, external scans and profile sync remain separately authorized.

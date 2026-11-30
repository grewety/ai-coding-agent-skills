---
metadata_version: 1
artifact: design
change: test-suite-in-process-speedup-and-hygiene-01m8ky0ahcn8q6yameqegxt4q2
---
# Design

## Context

The baseline uses modulo shard assignment and repeated process starts for exported decision and replay APIs. The current performance requirement mandates all baseline assertions, which this change deliberately replaces with equivalent behavior and measured coverage rather than indiscriminate retention. See the proposal and delta.

## Goals / Non-Goals

**Goals:** Reduce wall and CPU cost while preserving behavioral and security evidence and isolating fixtures.

**Non-Goals:** External CLI or contract changes, third-party dependencies, or unattended remote publication.

## Decisions

- **S1:** Call exported verifyArchive(), deliveryCommand() and evidenceCommand() in process for repeated lineage and delivery/runtime/operator assertions; split the lineage matrix. Record Git child environment in observe.mjs instead of a per-Git Node wrapper. Replace the 48 refused-environment and 32 C0/DEL workspace subprocess matrices with two representative CLI refusals per helper while retaining exhaustive fast in-process checks. Preserve positive and negative subprocess smoke for each of the eleven named entrypoints in the Goal Contract, including framing, arguments and exit statuses. Keeping all subprocess matrices would preserve cold-start cost.
- **S2:** Turn review-direct client/scenario loops into sharded fixtureTest entries. On POSIX use a /bin/sh metadata launcher and Python packet responder, retaining the Node responder when fixture source is modified; seed independently bound prepared exports for scenarios that do not test preparation. Reuse isolated copies of read-only Git templates in delivery-runtime-setup, low-touch-delivery, openspec-integration and review-direct-fixture, without sharing mutable worktrees.
- **S3:** Use duration-weighted LPT for shard assignment with deterministic fallback, prefer an owner-private Linux tmpfs scratch root after filesystem and ancestor checks with tmpdir fallback, batch pure unsharded suites, and sanitize applicable Linux worker PATH. Preserve standalone environment-sensitive fixtures, serial and cross-platform fallbacks; fold retired-package absence checks into skills.test.mjs.
- **S4:** Add fast under-10ms auditPiStream unit cases for whole-file streams, parallel tool calls and fail-closed branches alongside pi-json replay. Synchronize competing finish writers to demonstrate one winner and exit 42 for losers; run three consecutive stress checks. Retry local-update scratch teardown with maxRetries 5 and retryDelay 100. Retire 13 withoutSupersededRequirements historical calls and the byte-length equality pin, retaining 63488/65536 export limits, active/archive metadata and synthetic checkPromotion coverage. Derive expected versions from canonical SKILL.md and marketplace.json in the three affected tests. Align AGENTS.md verification and the measured-performance requirement. The current spec is 63220 bytes: minor unpinned introduction or prose tightening may be needed to keep the promoted spec at most 63488 bytes.
- **S5:** After live environment, canonical-root and topology checks, bound immutable full-OID object, tree, ancestry and attribute-free diff memoization by verified physical object-store identity. Recheck worktree, repository, index and inherited attributes, including system attributes through live Git check-attr; do not disable inherited system attributes or cache mutable state. Batch missing blob metadata and contents with strictly parsed cat-file --batch-check and --batch, and batch multi-argument rev-parse in worker-runtime-policy.mjs. Fall back to live Git for unsupported layouts. Keep detached gate snapshots independent and without alternates. Synchronize delivery 1.14.8, reviewer 0.29.6, workflow bundle 1.14.8 and orchestration bundle 1.19.6 with affected current documentation; add no package files or dependencies.

## Risks / Trade-offs

- In-process assertions can miss CLI integration regressions → retain explicit success and failure process smoke and compare full aggregate V8 coverage.
- Template copies or sharding can leak state or lose tests → per-test scratch roots, read-only templates, deterministic inventory and serial parity.
- Timing and coverage vary by host → capture baseline before edits and candidate on the same comparable host; preserve raw evidence, including top five suite times and CPU totals.
- Race or teardown changes could hide failures → explicit contention barrier, three stress runs and an independently successful local-update run.
- Cached object data or batched parsing could mask mutable security state or confuse repositories → recheck topology, identity, environment and live workspace on every call, key only full OIDs by physical object store, bound cache and parsing, and test replacement refs, grafts, alternates, mutations, independent stores and byte-identical replay. Fail closed or use the existing live path for unsupported layouts.

## Migration Plan

Capture baseline timing and coverage before edits, make the scoped local changes, run the contract acceptance and gates, then independently review the exact candidate. Roll back by reverting the change through the separately authorized integration process.

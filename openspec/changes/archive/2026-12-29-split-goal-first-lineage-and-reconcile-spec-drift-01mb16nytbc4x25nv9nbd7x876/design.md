---
metadata_version: 1
artifact: design
change: split-goal-first-lineage-and-reconcile-spec-drift-01mb16nytbc4x25nv9nbd7x876
---

# Design

## Context

The Goal-First receipt part runs four stale-lineage rejections before archive replay; readiness also runs a waiver rejection. Both share setup in `exerciseLineage`. The pinned combined duration is 95,298 ms and the four-worker estimated peak is 96,287 ms. Of four evaluation-child discovery sites, worker estimates already use framing; inventory assertions, historical replay and supervisor registrations parse bare output.

## Goals / Non-Goals

Keep every assertion and isolated temporary fixture, reduce the largest Goal-First fixture duration below 95,298 ms, and make all fixture inventory evaluation output unambiguous. Record the four-worker estimated peak, including any increase from duplicated setup, and keep it below the existing 135,000 ms assertion in `tests/test-shard.test.mjs:1000`. The 96,287 ms baseline is the unrelated 50,853 + 45,434 ms clean-rebase pair, so a lower peak is not required. Treat the overall Windows CI peak wall time of 596 seconds in run `52547993217` as a no-regression observation. Do not change Task-Guided semantics or unrelated specs.

## Decisions

- Add a dedicated Goal-First stale-controls part and top-level fixture; keep the waiver with readiness and retain the other four controls in the new part, returning before replay. The receipt part independently builds its own state and executes the committed archive checks. This yields eight Goal-First top-level tests and leaves Task-Guided at seven. Reusing the existing helper with explicit parts avoids cross-test state; retaining the combined fixture would preserve the scheduling bottleneck.
- Emit `FIXTURE_NAMES_JSON ` plus the JSON inventory from each discovery evaluation child and require exactly one frame before parsing. Preserve removal of inherited Node test context and reject missing, duplicate or invalid frames. Export the shared `FIXTURE_NAMES_JSON ` framing/parsing helper from `tests/test-shards.mjs` next to `fixtureNames()`, for `tests/test-shard.test.mjs` and `tests/delivery-operations-supervisor.test.mjs` to use across all four discovery sites: historical replay, inventory assertions, supervisor registrations and worker estimates; changing the spec to accept bare output would leave reporter interference unresolved.
- Measure the separate fixtures with the established calibration process, replace the combined duration entry, recalculate counts and sorted-name digests, and recompute all four Goal-First worker estimates in `tests/fixture-shards.json` using the greedy longest-first schedule so they exactly match the new durations. CI file-to-shard placement and layout digests in `scripts/test-shard.mjs` and `scripts/shard-weights.json` stay unchanged; `tests/test-shards.mjs` owns only intra-file worker counts and fixture lanes. Preserve every existing parity, hotspot, guard and duration assertion or update its inputs to reflect the actual inventory; do not weaken thresholds to pass.
- The prescribed fixture split and staged authority make this a Task-Guided plan. Only authorized later work may advance tasks or synchronize the current spec.

## Risks / Trade-offs

- Duplicated setup can add total work → measure each fixture and compare worker loads and total duration; verify exact-once sharding and direct runs.
- Estimates do not establish native wall time → observe equivalent Windows CI peak wall time for regression against the Wave-51 596-second baseline (run `52547993217`) when a separately authorized native run is available; report blocked or inconclusive evidence rather than claiming success.
- Framing may hide malformed output → demand exactly one frame and test noisy, missing, duplicate and malformed output where practical.

## Migration Plan

Land the fixture and framing changes with calibrated inventories and the current spec synchronized from the delta in an authorized implementation. Run the affected suites and repository gates. Revert the changes together if necessary so the spec, fixture names and timing pins remain consistent.

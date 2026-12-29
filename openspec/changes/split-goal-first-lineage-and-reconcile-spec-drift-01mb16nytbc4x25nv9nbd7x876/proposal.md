---
metadata_version: 1
artifact: proposal
change: split-goal-first-lineage-and-reconcile-spec-drift-01mb16nytbc4x25nv9nbd7x876
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1215
---

# Proposal

## Why

The native scheduling spec requires independent Goal-First stale-evidence and archive fixtures, but the current receipt fixture combines them, leaving a long Windows shard tail. It also requires framed discovery inventories while three of four evaluation-child discovery paths use bare JSON.

## What Changes

- Split Goal-First stale-evidence controls from committed archive replay, retain all existing checks and independently schedule the resulting fixtures.
- Calibrate fixture durations and inventory pins, requiring the largest Goal-First fixture duration to fall below 95,298 ms. Record the four-worker estimated peak (currently 96,287 ms), including any increase from duplicated setup, and keep it below the existing 135,000 ms assertion in `tests/test-shard.test.mjs:1000`. Treat the Wave-51 Windows CI peak wall time of 596 seconds in run `52547993217` as a no-regression observation.
- Frame and parse evaluation-child fixture inventories consistently, including inventory assertions, historical replay, supervisor registrations and worker estimates, using a shared `FIXTURE_NAMES_JSON ` framing/parsing helper exported by `tests/test-shards.mjs` next to `fixtureNames()` for `tests/test-shard.test.mjs` and `tests/delivery-operations-supervisor.test.mjs`.
- Update the direct-run Goal-First count in the native scheduling spec while preserving the Task-Guided count.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-test-scheduling`: independent lineage scheduling, direct-run counts, and consistently framed fixture discovery.

## Impact

Scope is the native-test-scheduling delta and eventual current spec, `tests/item55-pr-fix-lineage-goal-first.test.mjs`, `tests/item55-pr-fix-lineage-fixture.mjs`, `tests/test-shard.test.mjs`, `tests/delivery-operations-supervisor.test.mjs`, `tests/fixture-durations.json`, `tests/fixture-shards.json`, and `tests/test-shards.mjs`. Adding `tests/fixture-shards.json` and `tests/delivery-operations-supervisor.test.mjs` extends the scope relative to issue #1215. CI file-to-shard placement and layout digests in `scripts/test-shard.mjs` and `scripts/shard-weights.json` stay unchanged; `tests/test-shards.mjs` owns only intra-file worker counts and fixture lanes. Preserve direct execution, all stale and waiver assertions, archive replay, platform guards and shard parity. Other capability specs and README are excluded. This is compatible with Task-Guided lineage behavior; no production API changes are intended.

Planning is local and uncommitted. Implementation, external runs and protected finish require their own applicable approval and grants; this proposal provides none. The standing brief ceilings are 120 minutes, unlimited budget mode and 12 reviews.

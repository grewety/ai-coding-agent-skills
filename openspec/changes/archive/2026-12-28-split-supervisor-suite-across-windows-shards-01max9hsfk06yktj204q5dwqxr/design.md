---
metadata_version: 1
artifact: design
change: split-supervisor-suite-across-windows-shards-01max9hsfk06yktj204q5dwqxr
---

# Design

## Context

The Supervisor file registers fixture tests and imports Wave-Train cases, including generated runner titles. Its inventory check replays registrations before platform skips and checks recorded four-worker totals, duration estimates and historical Windows replays. The test runner assigns fixture workers by suite name; file-level shard placement is separate. Therefore moving an import or changing a filename alone can silently lose cases, alter scheduling or replay accounting.

## Approach

Before changes capture a machine-readable exact multiset of registrations, generated runner titles, nested subtests and inline assertion/check content and comparable aggregate coverage. Partition the Wave-Train registration along a coherent runner boundary, preserving every body and its isolated scratch roots; preserve registration order when meaningful. Compare the union after extraction to the baseline, including multiplicity and all conditional paths. Keep or adapt the existing title inventory checks to cover both suites and prove neither missing nor duplicated cases. Do not equate top-level titles alone with assertion preservation.

Register the new file in deliveryOperationsSuites, shardCounts and lowCpuLinuxSuites in tests/test-shards.mjs, and add `delivery-operations-supervisor-runner.test.mjs` to `expectedWorkerCounts` with 4 workers in `scripts/fixture-duration-parity.mjs`, not to `legacySuites`. This makes `checkFixtureDurationParity` enforce strict duration and worker-sum parity for the new suite; retain the existing exact-total checks for both suites. Recalculate fixture durations and fixture-shards for both suites with four internally balanced workers; account for file-specific fixture registration and collision/duplicate titles. Preserve existing duration evidence and historical replay records. Tests must verify exact registrations and distinct files, not just totals.

Follow `calibration.deliveryOperationsSplit`: apportion each original `delivery-operations-supervisor.test.mjs` span between the two suites in proportion to their summed fixture durations, using a labeled estimate that transparently preserves each original unsplit total. Apply this to all four inventory-keyed span tables: `windowsSpansMs`, `macosSpansMs`, `blacksmithWindows.spansMs` and `blacksmithMacos.spansMs`, whose keys must exactly match the discovered inventory. Add a test in `tests/test-shard.test.mjs` proving the two apportioned spans sum to each original span. Derive `win32`, `darwin`, `blacksmithWindows.weightsMs` and `blacksmithMacos.weightsMs` from those spans with their existing exact formulas. Historical calibration run IDs, original unsplit totals, replay ceilings and raw `blacksmithWindowsReplay*` records stay unchanged. Record PR #1126 run 52211127674 alongside them as additive calibration evidence, with provenance and its observed 971810 ms unsplit suite span; do not represent apportioned estimates as measurements.

Place the two files on different feasible win32/6 Blacksmith seed groups, preserving existing hotspot and anchor constraints, including selection subsets and historical replays. Check all native layouts and deterministic exact-once inventory. Change only the live-inventory assertion in `tests/test-shard.test.mjs` from 77 to 78; the historical replay 52139924260 assertion stays 77. Update the four pinned layout fingerprints for `win32/6`, `win32/8`, `darwin/2` and `darwin/4` only after balance, hotspot separation and replay-ceiling tests pass. Add explicit separation tests. In `tests/workflow-hardening.test.mjs`, add only the new filename to the discovered delivery-operations list and keep the exact-list assertion intact. If the combined constraints cannot be satisfied, stop and report evidence rather than relaxing limits.

## Verification and boundaries

After authorized execution, run affected suites, documentation, build, strict OpenSpec, issue metadata and candidate gate as enumerated in the Goal Contract. Compare candidate headroom alerts with the same base and reject any new alert. Preserve behavioral, security and aggregate coverage evidence, and report modeled shard totals. Historical PR telemetry is a baseline; only a separately authorized comparable hosted run can establish the <600-second outcome. No hosted execution is authorized by this plan.

Phase 1 remains an uncommitted draft awaiting Supervisor charter review; the handover stage is a planning checkpoint and is not proof of accepted review, approved freeze, execution authority or a committed plan.

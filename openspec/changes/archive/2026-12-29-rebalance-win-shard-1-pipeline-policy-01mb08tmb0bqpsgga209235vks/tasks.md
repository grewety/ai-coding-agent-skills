---
metadata_version: 1
artifact: tasks
change: rebalance-win-shard-1-pipeline-policy-01mb08tmb0bqpsgga209235vks
---

# Tasks

## 1. Policy fixture scheduling

- [x] 1.1 Inventory policy case names, assertions, platform guards and setup/cleanup; review an old-to-new mapping of every subtest, assertion and guard before updating any digest. Split into independent top-level fixture groups in existing Supervisor suites and verify direct and sharded execution covers every case exactly once with isolated state.
- [x] 1.2 Recalibrate fixture durations and four-worker totals with explicit provenance. Update the 160-title count, aggregate digest, affected seven-suite title digests, exact `runner: ` titles list as needed and 93,835 ms runner worker peak in `tests/delivery-operations-supervisor.test.mjs` and `tests/test-shard.test.mjs`, based on the reviewed mapping. Preserve unique titles, explicit positive durations, 15-title suite minimum and worker spread <= 1.05; verify discovery, duration parity and behavioral, security and aggregate V8 coverage. Record run 52464123191 job 162299932798 and all 15 policy case durations in the Design Decision 2 provenance block to size the factored groups, without changing historical placement shards or digest. Record the 513,324 ms policy duration (513,323.601 ms unrounded), 513,329.6123 ms parent, 759,920 ms runner file span, 759,955 ms shard TAP span (759,954.9127 ms unrounded), 786 s job wall time and overlapping companion file spans; the 480 s log delta understated policy duration by about 33 s. Inventory pins through `tests/delivery-operations-supervisor.test.mjs:325-463`, including both live-total pins and the historical replay pins and projection guard in Decision 4. Preserve 2,730,057 as a historical baseline, compute the increased Windows conversion budget and shared live denominator in script and test as specified in Design Decision 2, and reproduce the old schedule where the stale 7 ms weight stacked the 513,324 ms policy workload onto an already loaded runner worker lane (244–254 s + 513.3 s = 758–767 s, matching the observed 759,920 ms runner file span), and account for the 759,955 ms shard TAP span / 786 s job wall time before setting a justified new load band and projection with max/min <= 1.05.
- [x] 1.3 Rebalance Windows 12-shard weights and current shard 1 companions against the run's actual layout and capacity; update eligible index pins only for explained placement changes. Apply the Design Decision 4 invariant table, including recomputation of all four apportioned Supervisor span tables, derived platform weights and darwin/2 sums and peaks when totals change, and layout digests only when their layouts change. Verify twelve anchors and delivery suites, 84-file inventory, deterministic placement, historical pins and replay ceilings, macOS and hosted Windows constraints using `node --test tests/test-shard.test.mjs` and affected suites.

## 2. Integration verification

- [x] 2.1 Run affected Supervisor suites, `node --test tests/documentation.test.mjs`, `npm run build`, `openspec validate --all --strict`, `node scripts/validate-openspec-metadata.mjs --require-issue`, and `npm run check:candidate -- --base origin/main --json`; resolve failures without weakening invariants.
## Workflow follow-up

- At PR/finish time, obtain separately authorized comparable Blacksmith Windows and macOS PR measurements before crediting performance: capture all shard wall times, five slowest suites, baseline and candidate runner classes, flakes, timeouts, memory and coverage; confirm hosted win32/8 guard evidence and report model versus observation separately. Live PR runs are outside local candidate execution.

- Submit exact-candidate review and protected publication only under their separate authority.

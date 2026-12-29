---
metadata_version: 1
artifact: design
change: rebalance-windows-runner-test-shards-01mazrtpbr3sdn2zwye87d58z8
---

## Context

`checkShardInventory` compares every discovered test entrypoint with both platform weight tables. `test-shards.mjs` independently partitions registered fixtures among workers and uses fixture duration and worker-load estimates. The scheduler has distinct Windows six- and twelve-shard and macOS two-shard calibration, seeded anchors and historical replay ceilings. Retain the exact 12 independently scheduled delivery-operations files and their 12 Windows anchors; rebalance registrations within those files without inventing historical measurements.

The preclaim entrypoint invokes `testPreclaimRecovery` and dirty/locked before-claim cases; lifecycle invokes `testParallelFailure` and unknown/offline before-claim cases; boundary invokes `testRunnerPipeline`, malformed/race before-claim and `testTerminalBoundary`; runner contains recap, correction and effect-reconciliation cases. Some of these helpers register one parent test containing many nested subtests, so moving a single invocation alone may leave a dominant indivisible test. The supplied run totals are shard-level observations, not verified per-case measurements.

## Goals / Non-Goals

**Goals:** Reduce modeled and, when independently observed, actual Windows tail latency while preserving every test, isolation, replay and aggregate coverage. Keep the existing macOS balance and hosted Windows compatibility observable.

**Non-Goals:** Changing product behavior, CI matrices, test concurrency bounds, package versions or the current specifications. Do not claim that a modeled 360-second target has been achieved on native hardware.

## Decisions

1. Before implementation, inspect per-file and per-job timing from runs 52442292922 and 52399320030 via `gh` if accessible, or reproduce the 904s preclaim, 563s lifecycle and 518s boundary tails in `windowsPlacementMs` or calibrated weights. Record provenance and establish a corrected modeled baseline before comparing candidate peak; distinguish estimates from measurements. Distribute heavy runner, preclaim, lifecycle and boundary work among the existing seven Supervisor suites, especially evaluation (237s), recovery (325s) and supervisor (393s). Rebalance companion assignments on the currently 199–255s shards 2/12, 3/12, 8/12, 10/12, 11/12 and 12/12. Explicitly inspect the resulting `win32/12` placement and all 12 anchors; each file and companion must occur exactly once.
2. Factor `testPreclaimRecovery` into independent, uniquely titled groups: discovery; readiness stalls and lost response; resume and legacy custody; live drain (explicitly including `app-server waits for the dedicated process to exit`); and the ordered claim/lease/stale-writer sequence (explicitly including the linked-workspace `Unverified workspace` rejection, or placing that rejection in its own fresh-fixture group). Factor `testEffectReconciliation` (`148,514 ms`, `tests/delivery-operations-wave-train.mjs:3308`) similarly into independent uniquely titled fresh-fixture groups (for example pre-call, lost acknowledgement, and unknown outcomes) if `runner` (`451s` on shard `1/12`) needs to shed load below the `<= 1.05` worker-balance floor, or explicitly record retaining `runner`'s load if balanced sufficiently by companion/other-suite moves. Examine other dominant parents in `tests/delivery-operations-wave-train.mjs` similarly. Give each independent group a fresh `runnerFixture`; retain shared-state ordering and `progress.wave = 2` semantics within the relevant sequence. Preserve every assertion, nested case and skip condition. Review an old-to-new title and case mapping before updating digests, proving zero lost cases. Preserve the `testWaveTrain` assertion `assert.equal(recorded?.skill_version, "1.42.0")` untouched; if the parallel change merges first, retain `1.42.1`.
3. Recompute worker counts and fixture estimates from registrations and evidence; keep private homes, temp directories and cleanup semantics. Calibrate platform and Blacksmith maps with provenance. Preserve historical observations and ceilings without presenting estimates as measurements or relaxing limits. The historical replay checks for `preclaimRunnerMs` and `credentialRunnerMs` must remain valid against the sum of split titles, or use separate immutable historical replay totals when updated per-title estimates model the 904s tail. Verify inventory, parity, replays, deterministic layouts and macOS balance; report the corrected baseline and candidate peak. Comparable native runner evidence requires separate authority.

### Placement and evidence invariants

| Contract | Treatment |
| --- | --- |
| `windowsSixShardSplitSpansMs` and `briefsSplit` pins | must-not-change |
| `supervisorSplit.originalSpansMs` and deterministic weight formulas | must-not-change |
| Original `blacksmithWindowsReplay52177722626` and `blacksmithWindowsReplay52203744383` totals, spans, ceilings and historical span digests | must-not-change; keep the two historical replay checks valid, independent of revised estimates if necessary |
| `blacksmithWindowsTwelve` observations, digest, and span list (`52266799586`, `52274185213`) | must-not-change |
| `assertShippedBlacksmithWindowsSeedGroups` and 84-file inventory count in `tests/test-shard.test.mjs` | must-not-change |
| Twelve Blacksmith Windows `live` estimate map, companion index pins, reserved-slot logic, `180–240s` band (`tests/test-shard.test.mjs:350-421`), calibration equality (`395-397`), companion comparison (`399`), and residual loop (`scripts/test-shard.mjs:174-181`) | must-update from recorded run `52442292922` / `52399320030` evidence: replace with a justified absolute band around the corrected calibrated model retaining `max / min <= 1.05` spread; either re-bind the `395-399` equality and residual calculation to the new run's separately recorded observations or evaluate the historical equality against a frozen historical estimate map, leaving `blacksmithWindowsTwelve` observations untouched |
| Supervisor suite map, per-suite title digests, expected `runner:` titles, 15-title minimum, `<= 1.05` worker balance, and `148,514 ms` runner peak pin (`tests/delivery-operations-supervisor.test.mjs`, `tests/test-shard.test.mjs:369`) | must-update as needed for the reviewed title mapping (updating the peak pin if `testEffectReconciliation` splits while retaining `<= 1.05` worker balance, the 15-title minimum, and full coverage) |
| Aggregate title count and digest | must-update when `testPreclaimRecovery`, `testEffectReconciliation`, or any other reviewed dominant parent splits into independent titles; otherwise retain and verify |
| Aggregate `2,730,057 ms` sum in `tests/delivery-operations-supervisor.test.mjs:426` and `tests/test-shard.test.mjs` | either preserve or update with recorded provenance while retaining `2,730,057 ms` as a separate historical baseline value |
| `tests/fixture-durations.json` and `tests/fixture-shards.json` | must-update to reflect evidence-backed estimates and registrations |
| `supervisorSplit.fixtureTotalsMs` and apportioned Supervisor entries across all four span tables (`windowsSpansMs`, `macosSpansMs`, `blacksmithWindows.spansMs`, `blacksmithMacos.spansMs`) | must-update deterministically from `fixture-shards` totals whenever suite totals change |
| `darwin/2` `expected` per-shard sums and peaks (`tests/test-shard.test.mjs:839-846`) | must-update **only** by deterministic recomputation from the re-apportioned spans |
| macOS replay `ceilings` (`tests/test-shard.test.mjs:848`, including `[277_300, 139_000]`) and load ratios (`darwin/2` `1.005`, `darwin/4` `1.001`) | must-not-change; any candidate exceeding them must adjust suite totals or macOS placement in `scripts/test-shard.mjs` (or stop) and must never relax ceilings |
| `scripts/shard-weights.json` `win32`, `blacksmithWindows`, `blacksmithMacos`, and top-level `darwin` weights | must-update as needed (`darwin` updated **only** through the deterministic weight formula, never ad-hoc), without altering historical pins |
| `scripts/test-shard.mjs` `windowsPlacementMs` and `windowsGroups` | must-update for the corrected baseline and balanced `win32/12` placement while retaining all 12 anchors |
| Pinned-inventory `win32/6` fingerprint (`tests/test-shard.test.mjs:550`) | must-not-change |
| Ordered layout fingerprints (`win32/12`, `win32/8`, `darwin/2`, `darwin/4`) and live-inventory `win32/6` digest (`tests/test-shard.test.mjs:545,548-561`) | must-update only when their layout changes; state the reason and verify the regenerated layout rather than weakening checks |

The exact 12-file contract leaves `tests/workflow-hardening.test.mjs`, `scripts/fixture-duration-parity.mjs`, and `tests/check-candidate.test.mjs` unchanged; inspect their assumptions before execution and revise scope if that conclusion fails.

## Risks / Trade-offs

- Splitting stateful nested cases can change test semantics → preserve setup and assertions, compare registration inventories and exercise affected suites.
- Estimated redistributed weights can misrepresent process startup and contention → identify estimates, preserve original observations and treat native comparisons as unverified until separately authorized.
- The parallel version-assertion change can conflict → avoid touching the assertion in `delivery-operations-wave-train.mjs`; reconcile its exact value if the parent advances.
- Rebalancing may degrade macOS or hosted Windows → retain their replay tests and inventory evidence, and stop if preservation cannot be demonstrated.

## Migration Plan

After separate execution authority, apply and validate the changes as one coherent candidate. Revert the candidate as a unit if partitioning or replay evidence regresses; no data migration is involved. Approval, external verification, commits and publication remain separate from this draft.

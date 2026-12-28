---
metadata_version: 1
artifact: design
change: win12-measured-calibration-and-taskkill-race-01may0p06ekm3cexw9dm32sbj4
---

## Context

The two retained Windows runs measured shard duration and job wall time, not individual file spans. Shards 1, 7 and 8 were persistent tails; shard 10 was light. The evaluation suite imports runner registration functions from the shared Wave-Train fixture, so the Driver must move registration calls between the two authorized Supervisor suites and preserve dependencies. The `deterministic runner cancels, resumes, relays and settles` case (`testRunnerSettlement`) took 335s on run 52266799586 and is 84,733 ms in `fixture-durations.json`; relocating it reduces win8 contention and companion load, while peak <= ~240s remains an evidence-bound target and needs a separate scope decision if the isolated case still exceeds 240s on hosted CI.

## Decisions

1. Append a calibration record with both run IDs, shard membership, observed spans and provenance. Never present whole-shard times as measured per-file durations. Derive and document conservative placement estimates from evidence and existing weights, replace provisional reserved and Briefs estimates, and independently replay and test all assignments. Keep historical records and replay ceilings byte-stable. Spread shard 7 companions to eligible lighter shards without weakening hotspot separations. The two-run observations are wall seconds / shard duration ms:

   | Shard | 52266799586 (PR #1132) | 52274185213 (PR #1135) |
   | --- | ---: | ---: |
   | 1 | 283 / 259302 | 280 / 252289 |
   | 2 | 229 / 202442 | 214 / 185867 |
   | 3 | 201 / 168031 | 198 / 170076 |
   | 4 | 243 / 211811 | 195 / 166396 |
   | 5 | 239 / 207443 | 204 / 176788 |
   | 6 | 226 / 198820 | 213 / 186636 |
   | 7 | 285 / 257293 | 283 / 253261 |
   | 8 | 369 / 339880 | 310 / 287902 |
   | 9 | 236 / 208091 | 219 / 189083 |
   | 10 | 170 / 141249 | 187 / 156452 |
   | 11 | 233 / 202750 | 247 / 219356 |
   | 12 | 215 / 182876 | 209 / 185291 |

   Both used `blacksmith-4vcpu-windows-2025`. Preserve byte-for-byte `supervisorSplit.fixtureTotalsMs`, `windowsSpansMs`, `macosSpansMs`, `blacksmithWindows`, and `blacksmithMacos`, plus all non-win32/12 layouts and fingerprints (`win32/8`, `win32/6`, `darwin/2`, `darwin/4`), with a zero-net-duration swap: move `testRunnerSettlement` (84,733 ms; registers `deterministic runner cancels, resumes, relays and settles`, the 335s win8 outlier on 52266799586) and six small evaluation fixtures totaling 1,392 ms (807 + 279 + 151 + 129 + 24 + 2) into `tests/delivery-operations-supervisor.test.mjs`; move `runner: before claim apply` (64,200 ms) and `testWebhookGrace` (21,925 ms) into `tests/delivery-operations-supervisor-evaluation.test.mjs`. Each direction totals 86,125 ms. Phase 2 must confirm with `tests/test-shard.test.mjs` and `scripts/fixture-duration-parity.mjs`, preserving all seven <= 1.05 greedy four-worker bounds.
2. Move heavy registration calls and, where required, self-contained fixtures between the evaluation and main Supervisor files according to Decision 1's exact zero-net-duration swap. Keep the shared Wave-Train helper and sibling files unchanged unless separately authorized; preserve all 149 titles once, seven <= 1.05 worker bounds, duration parity, explicit duration estimates and all assertions and guards. Recalculate fixture-shards from final registrations. Verify `fixture-durations.json` remains consistent without editing it unless separately authorized.
3. In `execute`, preserve the initial failure for confirmed exit only on the Windows `taskkill` path (`if (windows)`) after failed termination. `execFileSync` blocks the event loop, so `exitCode`/`signalCode` do not update synchronously. Treat only `ESRCH` from `process.kill(child.pid, 0)` as confirmed exit; probe success, `EPERM` or any other error is unconfirmed and fails closed with `Unconfirmed process tree cancellation` and `child.kill()`. Leave POSIX process-group error handling unchanged. Provide a clean cross-platform regression seam, such as an internal/exported helper or `execute` test hook that does not widen untrusted inputs; nested subtests must cover ESRCH -> original error, successful live-child probe -> unconfirmed error, and EPERM/other probe error -> unconfirmed error on Linux, macOS and Windows. Do not claim descendant-tree settlement from leader exit beyond this race behavior.
4. Update complete modified delta requirements without dropping existing scenarios or normative qualifiers. Correct twelve suites, 78-file historical replay and current Windows calibration and placement. Keep each requirement body <= 500 characters. Archive alone promotes the delta. Correct the `.github/AGENTS.md` macOS bound in implementation.
5. Synchronize Supervisor 1.31.16, marketplace 1.49.23, all declared companions and version assertions; maintain README below 15,200 bytes. Use synthetic fixtures. Stop for scope authority if safe movement requires excluded files or sibling ownership cannot be established.

The `Windows cancellation race handling` requirement is recorded in `native-test-scheduling` to stay within this brief's single `scope_specs: native-test-scheduling` boundary; the race surfaced as a Windows CI flake on PR #1132.

## Verification and risks

Run the scoped suites and root gates in the Goal Contract, including explicit fixture-duration parity and deterministic coverage checks. Measure README bytes and inspect candidate JSON for zero failures, semantic errors and new headroom alerts. Never weaken the seven worker bounds or historical replays to satisfy a projection. Later, separately authorized comparable Windows native results must include all 12 shards and five slowest suites; target median <= 198 seconds and peak about 240 seconds, and do not claim measured improvement without that evidence. Native Windows and macOS verification remains CI responsibility; this Linux planning phase provides no performance proof.

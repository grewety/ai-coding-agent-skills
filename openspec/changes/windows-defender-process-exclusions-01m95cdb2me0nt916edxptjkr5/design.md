---
metadata_version: 1
artifact: design
change: windows-defender-process-exclusions-01m95cdb2me0nt916edxptjkr5
---

# Design

## Context

The `verify-native` matrix step **Expose Git for Windows fixture tools** runs with `if: runner.os == 'Windows'` and `shell: pwsh` before checkout and Node setup. It adds Git's `usr/bin` to `GITHUB_PATH`, selects hosted x64 Python 3, adjusts its ACLs and adds its directory to `GITHUB_PATH`. Its last line is:

```powershell
Add-MpPreference -ExclusionPath $env:TEMP, $env:RUNNER_TEMP, $env:GITHUB_WORKSPACE -ErrorAction SilentlyContinue
```

The current `ci-supply-chain` spec is 9,173 bytes at `fad6d97`. Preserve its existing requirements for action pins, checkout credentials, verification and Pages permissions, release inputs and gates, trigger concurrency, aggregate verification and trusted scanner resolution. Phase 1 adds a delta only. Each new requirement body stays within the strict validator's 500-character limit.

## Goals / Non-Goals

Reduce hosted Windows verification wall time while preserving the full test inventory, native concurrency, fixture isolation, serial execution and platform skip guards. Ubuntu, macOS, scratch-volume selection, the runner pilot and all other test sources are outside scope.

## Decisions

### Workflow placement and executable scope

Keep the existing path exclusion step. Add a dedicated `pwsh` step in `verify-native` immediately after `npm ci` and before `npm test`, guarded by `matrix.os == 'windows-latest' && runner.os == 'Windows'`. Resolve the full Node 22 path from pinned setup-node, the Git executable from the hosted Git installation and Python from the exact hosted x64 Python already selected by the Windows setup step. Check that the three paths point to the expected executable leaves under trusted runner installations. Reject missing paths, aliases, wildcards, basename-only entries and executables from the workspace or temporary directories.

Use a single additive `Add-MpPreference -ExclusionProcess` call with the three validated full paths. Compare the before and after preferences and require exact readback on the benchmark. Track which entries the job owns and remove only those entries immediately after `npm test` in a Windows-only cleanup step that runs on test failure as well. If setup partially fails, restore and verify the prior process list before falling back to ordinary verification. An unverified restore fails verification. The existing npm steps, ordering, workflow permissions, pins and aggregate job stay in place.

### Offline contract

`tests/ci-supply-chain.test.mjs` already parses workflow YAML and checks all workflow references for pins and checkout settings. Its CI assertions cover triggers, permissions, the matrix, Node 22, the exact npm command steps and aggregate behavior. It currently does not read `.github/AGENTS.md` or assert the Defender commands. Use `.github/AGENTS.md` as the source of the runner and supply-chain policy during review.

Extend that suite using the parsed job and step structure to require the Windows-only guards and PowerShell shell, enforce apply and cleanup placement, and check the exact executable-path inputs, existing path exclusions and owned cleanup. Check for additional exclusion mutations elsewhere in CI. Use synthetic mutations to prove the assertions catch a missing or weakened guard, a fourth executable, a name-only or wildcard entry, a moved step and missing failure cleanup. Preserve the existing permission, pin, checkout and npm assertions. The offline test reads YAML and script text without executing Defender commands.

### Same-runner evidence and decision

| Historical Windows run | Tested SHA | Job (s) | Reported test harness (s) |
| --- | --- | ---: | ---: |
| 47646672682 | `68aa932` | 1106.0 | 1076.9 |
| 47643712314 | `f7a8351` | 1417.0 | 1375.3 |
| 47633702237 | `2f9de3b` | 1889.0 | 1844.4 |

The retained timings are in the archived design for `native-test-runner-concurrency-01m94yp3g6kc3q2mdc2ytbz775`. The smallest historical job was 1072.0 s at `69e2c49` (run 47610518478). The first row is the last measured integrated implementation before the planning parent `fad6d97`. GitHub job timestamps reproduce the job totals, while its rounded step timestamps give 1079, 1379 and 1848 s. The reported harness timing uses the test log's duration and excludes step overhead.

With separate hosted-run authority, collect two pairs on fresh hosted Windows VMs, using the same VM for both arms of each pair. Alternate baseline-first and candidate-first. Use the same exact test source and lockfile, toolchain paths and versions, runner image and hardware, fixture settings, working paths and dependency/cache starting conditions within each pair. Keep the existing path exclusions in both arms and restore/read back the preceding process exclusions between arms. Only the candidate arm enables the three process exclusions. Arrange separate authorized benchmark transport with enough time for both arms without changing the shipped workflow or pilot.

Record exact refs, run and job IDs, image and tool versions, exclusion readback and cleanup, elapsed time for equivalent verification work including exclusion overhead, elapsed `npm test` wall time, test harness duration, pass/fail/skip totals, and the five slowest top-level suites with their names and durations from existing test output for each arm. Suite durations can overlap under sharding. Preserve the historical comparison as context.

Keep the candidate only when both pairs reduce `npm test` wall time by at least 10% and 60 seconds each, and equivalent verification wall time improves in both pairs after counting exclusion setup and cleanup. Require unchanged suite outcomes and inventory, verified preferences and cleanup, passing offline gates, and security review. A failed gate, mismatched environment or insufficient evidence means drop the exclusions and candidate-only assertions and withhold promotion of the delta.

## Risks / Trade-offs

Full-path process exclusions affect files opened by the selected executables, including beyond the existing excluded directories. Microsoft also documents effects on network protection and attack surface reduction for excluded processes. Limit exposure to the hosted test window, with credential persistence disabled and no new grants. Drop the candidate if review finds those effects incompatible with the required protections for pull-request code. [Microsoft Defender exclusions overview](https://learn.microsoft.com/defender-endpoint/microsoft-defender-antivirus-exclusions-overview)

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

Keep the existing path exclusion step and export its selected Python executable's full path to `GITHUB_ENV` as `AI_SKILLS_CI_PYTHON_EXE`. Add a dedicated `pwsh` step in `verify-native` immediately after `npm ci` and before `npm test`, guarded by `matrix.os == 'windows-latest' && runner.os == 'Windows'`. Node 22 is installed by `setup-node`, and placing the step after `npm ci` limits the exclusion window to tests. Resolve the full `node.exe` path supplied by pinned `setup-node`. Derive the hosted Git root from the resolved Git launcher and verify both `<GitRoot>\cmd\git.exe` and `<GitRoot>\mingw64\bin\git.exe`, which performs the fixture work. Read `AI_SKILLS_CI_PYTHON_EXE` and verify that it matches the resolved `python` application. Require all four exact executable paths to exist within the job's respective trusted toolchain roots. Reject missing paths, aliases, wildcards, basename-only entries and executables from the workspace or temporary directories.

Use a single additive `Add-MpPreference -ExclusionProcess` call with the four validated full paths. Compare the before and after preferences and require exact readback on the benchmark. Track which entries the job owns and remove only those entries immediately after `npm test` in a Windows-only cleanup step that runs on test failure as well. If setup partially fails, restore and verify the prior process list before falling back to ordinary verification. An unverified restore fails verification. The existing npm steps, ordering, workflow permissions, pins and aggregate job stay in place.

### Offline contract

`tests/ci-supply-chain.test.mjs` already parses workflow YAML and checks all workflow references for pins and checkout settings. Its CI assertions cover triggers, permissions, the matrix, Node 22, the exact npm command steps and aggregate behavior. It currently does not read `.github/AGENTS.md` or assert the Defender commands. Use `.github/AGENTS.md` as the source of the runner and supply-chain policy during review.

Extend that suite using the parsed job and step structure to require the Windows-only guards and PowerShell shell, enforce apply and cleanup placement, and check the exact four executable-path inputs, existing path exclusions, owned cleanup and the export, consumption and comparison of `AI_SKILLS_CI_PYTHON_EXE`. Check for additional exclusion mutations elsewhere in CI. Use synthetic mutations to prove the assertions catch a missing or weakened guard, a fifth or unapproved executable, a bare filename or wildcard, a missing or altered Python handoff, a moved step and missing failure cleanup. Preserve the existing permission, pin, checkout and npm assertions. The offline test reads YAML and script text without executing Defender commands.

### Same-runner evidence and decision

| Historical Windows run | Tested SHA | Job (s) | Reported test harness (s) |
| --- | --- | ---: | ---: |
| 47646672682 | `68aa932` | 1106.0 | 1076.9 |
| 47643712314 | `f7a8351` | 1417.0 | 1375.3 |
| 47633702237 | `2f9de3b` | 1889.0 | 1844.4 |
| 47610518478 | `69e2c49` | 1072.0 | 1044.7 |
| 47633121733 | `7e4c420` | 1687.0 | 1645.7 |
| 47640357110 | `b998839` | 1849.0 | 1801.8 |

The retained timings are in the archived design for `native-test-runner-concurrency-01m94yp3g6kc3q2mdc2ytbz775`. The six default-bound Windows jobs span 1072.0 to 1889.0 s with a median of 1552.0 s (middle observations 1417.0 and 1687.0 s). The reported harness median is 1510.5 s using the displayed rounded inputs. The first row is the last measured integrated implementation before the planning parent `fad6d97`. GitHub job timestamps reproduce the job totals, while its rounded step timestamps give 1079, 1379 and 1848 s. The reported harness timing uses the test log's duration and excludes step overhead.

With separate hosted-run authority for each run, collect at least two ordinary PR runs for the same exact candidate SHA on fresh `windows-latest` VMs. Compare with the retained default-bound series from the same runner class. Each job runs `npm test` once within the existing `timeout-minutes: 40`, using the normal PR workflow without a temporary harness or pilot changes. Compare image and hardware records, toolchain versions, dependency and fixture inputs, test commands, inventory, concurrency and cache settings. Document historical differences and treat a material difference that could explain the result as inconclusive.

Record exact refs, run and job IDs, image and tool versions, exclusion readback and cleanup, total job wall time including exclusion overhead, `npm test` step wall time, test harness duration and pass/fail/skip totals. Retain the five slowest top-level suites by name and duration per candidate run and per baseline run, using the archived design and CI logs. Suite durations can overlap under sharding. Compare job wall time to job wall time and harness duration to harness duration.

Keep the candidate only if every measured candidate run improves both job wall time and test harness duration by at least 10% and 60 seconds against their respective retained medians. Report each result against the full baseline range as well. If the measured improvement remains indistinguishable from hosted variance or confounding changes, classify it as inconclusive. Require unchanged suite outcomes and inventory, exact preference readback and cleanup, passing offline gates, and security review. Add one runner-contract sentence to `.github/AGENTS.md` only when retaining the exclusions. A failed gate, mismatch or insufficient evidence means drop the exclusions and candidate-only assertions, withhold delta promotion and leave `.github/AGENTS.md` unchanged.

## Risks / Trade-offs

Full-path process exclusions affect files opened by the selected executables, including beyond the existing excluded directories. Microsoft also documents effects on network protection and attack surface reduction for excluded processes. Limit exposure to the hosted test window, with credential persistence disabled and no new grants. Drop the candidate if review finds those effects incompatible with the required protections for pull-request code. [Microsoft Defender exclusions overview](https://learn.microsoft.com/defender-endpoint/microsoft-defender-antivirus-exclusions-overview)

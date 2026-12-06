---
metadata_version: 1
artifact: tasks
change: windows-defender-process-exclusions-01m95cdb2me0nt916edxptjkr5
---

# Tasks

## 1. Prepare and verify the scoped candidate

- [ ] 1.1 Under separate local implementation authority, implement the guarded Windows setup and owned cleanup around `npm test` in `.github/workflows/ci.yml`. Export the selected hosted Python executable from the existing setup step via `GITHUB_ENV` as `AI_SKILLS_CI_PYTHON_EXE` and verify the Defender step matches it to the resolved `python` binary. Preserve the path exclusions, other matrix legs and supply-chain controls.
  Record `Get-MpComputerStatus` fields `RealTimeProtectionEnabled` and `AMRunningMode` and `Get-MpPreference` fields `ExclusionPath` and `ExclusionProcess` per run before the existing path exclusions and again before adding process exclusions. Skip the process change unless Defender reports `RealTimeProtectionEnabled = True` and `AMRunningMode = Normal`. Also skip if pre-existing exclusions already cover the toolchain or workspace drives, or readback cannot establish those prerequisites.
- [ ] 1.2 Extend `tests/ci-supply-chain.test.mjs` with offline checks for the Python path handoff, the four exact executable paths, Windows guards, step placement and cleanup. Check the `AMRunningMode = Normal` gate and prove rejection with one synthetic mutation that removes it. Exercise the other synthetic mutations in the design. Run the focused suite, full `npm test`, build, strict OpenSpec validation and issue metadata validation on the exact candidate.

## 2. Measure and decide retention

- [ ] 2.1 Under separate hosted-run authority, start with one ordinary candidate PR run on a fresh `windows-latest` VM. If run 1's pre-existing readback fails to establish `RealTimeProtectionEnabled = True` and `AMRunningMode = Normal` and absence of toolchain or workspace drive coverage, immediately record the experiment as inconclusive, drop the change and stop before a second run. If the readback passes, compare at least two candidate runs on fresh VMs with the retained default-bound Windows series. Keep `timeout-minutes: 40` and use the existing workflow without a temporary harness. Record job and npm test wall times, the five slowest suites per run, test parity, Defender status and preference evidence, and preference restoration.
  Keep the candidate only when every measured run beats both retained minima (1072.0 s job wall and 1044.7 s `npm test` harness wall) by at least 10% and 60 seconds, with job wall at or below 964.8 s, harness wall at or below 940.2 s, and zero new failures, timeouts or flakes. Require all design gates and the security review. Any status other than `RealTimeProtectionEnabled = True` and `AMRunningMode = Normal` makes the experiment inconclusive. So does pre-existing exclusions covering the toolchain or workspace drives, missing evidence or any other unmet condition. In that case, revert the workflow change and candidate-only assertions, withhold delta promotion and leave `.github/AGENTS.md` unchanged. If retained, add one runner-contract sentence to `.github/AGENTS.md`. Keep publication and finish subject to their own authority.

---
metadata_version: 1
artifact: proposal
change: windows-defender-process-exclusions-01m95cdb2me0nt916edxptjkr5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/238
---

# Proposal

## Why

The full native test run takes most of the Windows verification job. Historical job times span 1,072 to 1,889 seconds, so the effect of changing Defender configuration needs a controlled comparison.

## What Changes

- Evaluate four exact executable paths under the hosted Windows toolchain roots: Node 22's `node.exe`, `<GitRoot>\cmd\git.exe`, `<GitRoot>\mingw64\bin\git.exe` and the selected hosted `python.exe`.
- Add an offline workflow contract check and compare at least two separately authorized candidate PR runs on fresh `windows-latest` VMs with the retained default-bound Windows baseline series. Record the five slowest suites per run and keep the exclusions only if the design's performance and security criteria pass.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- A retained candidate adds a `ci-supply-chain` requirement for the scope and verification of Defender process exclusions.

## Impact

A retained candidate affects only the Windows matrix leg of `.github/workflows/ci.yml`, its offline contract test, one runner-contract sentence in `.github/AGENTS.md` and the corresponding capability delta. It adds no dependencies or platform requirements. Phase 1 authorizes the plan and its local commit. Execution requires separate approval and a bounded local grant. Hosted experiments and publication require separate authority.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Determine whether exact toolchain Defender process exclusions materially reduce hosted Windows native verification time and retain them only with passing controls and comparable hosted evidence.",
  "scope": [
    ".github/workflows/ci.yml",
    ".github/AGENTS.md",
    "tests/ci-supply-chain.test.mjs",
    "openspec/changes/windows-defender-process-exclusions-01m95cdb2me0nt916edxptjkr5",
    "openspec/specs/ci-supply-chain/spec.md"
  ],
  "invariants": [
    "Keep the complete npm test inventory, fixture isolation, serial execution, native concurrency and existing platform skip guards.",
    "Keep workflow-level contents: read, full lowercase 40-hex action pins and major-version comments, explicit checkout persist-credentials: false, and the aggregate verify job.",
    "Restrict new exclusions to four existing executable paths under the hosted Windows toolchain roots: Node, both Git for Windows executables and the exact selected Python. Preserve existing path exclusions, all other Defender controls and the 40-minute timeout.",
    "Keep Ubuntu and macOS job behavior, scratch-volume selection, the runner pilot and all other test sources unchanged."
  ],
  "nonGoals": [
    "Refactor fixtures, alter scheduling, change runner providers or modify the manual runner pilot.",
    "Publish, integrate or run a hosted experiment under planning or local execution authority."
  ],
  "adaptableAssumptions": [
    "The selected hosted image exposes verifiable absolute toolchain paths and allows the scoped preferences to be read back.",
    "Each run can record Get-MpComputerStatus RealTimeProtectionEnabled and AMRunningMode and Get-MpPreference ExclusionPath and ExclusionProcess before exclusions are added. Proceed only with RealTimeProtectionEnabled = True and AMRunningMode = Normal. Otherwise skip adding the process exclusions and classify the experiment as inconclusive, which requires dropping the exclusions. Pre-existing coverage of the toolchain or workspace drives has the same disposition.",
    "The ordinary PR workflow can collect comparable data from fresh windows-latest VMs within its existing 40-minute timeout."
  ],
  "acceptance": [
    "The offline check enforces the exact Windows-only exclusion contract and existing supply-chain checks pass.",
    "Measure at least two separately authorized candidate PR runs on fresh windows-latest VMs. Every measured run must achieve job wall at or below 964.8 seconds and npm test harness wall at or below 940.2 seconds against the retained default-bound minima, with zero new failures, timeouts or flakes, the five slowest suites recorded per run and Defender and suite parity verified.",
    "Add one runner-contract sentence to .github/AGENTS.md only for a retained candidate.",
    "If the experiment fails or is inconclusive, record the disposition and drop the proposed exclusions, their implementation-specific assertions and the unpromoted delta, with .github/AGENTS.md unchanged."
  ],
  "gates": [
    ["node", "--test", "tests/ci-supply-chain.test.mjs"],
    ["npm", "test"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop at the hosted experiment authority boundary or at local candidate readiness, and stop on scope drift, weakened safeguards or exhausted authority."
  },
  "budgets": {
    "corrections": 2,
    "minutes": 30
  }
}
```

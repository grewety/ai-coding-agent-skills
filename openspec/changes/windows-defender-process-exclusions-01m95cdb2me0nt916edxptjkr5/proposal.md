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

- Evaluate scoped process exclusions for the hosted Windows job's Node 22, Git for Windows and hosted Python executables.
- Add an offline workflow contract check and retain paired Windows timings, including the five slowest suites per arm. Keep the candidate only if it meets the performance and security criteria in the design.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ci-supply-chain` gains a conditional requirement for the scope and verification of Defender process exclusions.

## Impact

A retained candidate affects only the Windows matrix leg of `.github/workflows/ci.yml`, its offline contract test and the corresponding capability delta. It adds no dependencies or platform requirements. Phase 1 authorizes the plan and its local commit. Execution requires separate approval and a bounded local grant. Hosted experiments and publication require separate authority.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Determine whether exact toolchain Defender process exclusions materially reduce hosted Windows native verification time and retain them only with passing controls and paired evidence.",
  "scope": [
    ".github/workflows/ci.yml",
    "tests/ci-supply-chain.test.mjs",
    "openspec/changes/windows-defender-process-exclusions-01m95cdb2me0nt916edxptjkr5",
    "openspec/specs/ci-supply-chain/spec.md"
  ],
  "invariants": [
    "Keep the complete npm test inventory, fixture isolation, serial execution, native concurrency and existing platform skip guards.",
    "Keep workflow-level contents: read, full lowercase 40-hex action pins and major-version comments, explicit checkout persist-credentials: false, and the aggregate verify job.",
    "Restrict new exclusions to the actual hosted Windows job's Node, Git and Python executable paths. Preserve existing path exclusions and all other Defender controls.",
    "Keep Ubuntu and macOS job behavior, scratch-volume selection, the runner pilot and all other test sources unchanged."
  ],
  "nonGoals": [
    "Refactor fixtures, alter scheduling, change runner providers or modify the manual runner pilot.",
    "Publish, integrate or run a hosted experiment under planning or local execution authority."
  ],
  "adaptableAssumptions": [
    "The selected hosted image exposes verifiable absolute toolchain paths and allows the scoped preferences to be read back.",
    "Choose the separately authorized benchmark transport when the hosted run is approved, while preserving the paired protocol and thresholds."
  ],
  "acceptance": [
    "The offline check enforces the exact Windows-only exclusion contract and existing supply-chain checks pass.",
    "Two authorized paired Windows comparisons pass the predeclared performance, Defender and suite parity gates with the five slowest suites recorded for each arm.",
    "If the experiment fails or is inconclusive, record the disposition and drop the proposed exclusions, their implementation-specific assertions and the unpromoted delta."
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

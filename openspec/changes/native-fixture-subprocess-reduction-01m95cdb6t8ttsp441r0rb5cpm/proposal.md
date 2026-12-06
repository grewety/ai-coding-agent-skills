---
metadata_version: 1
artifact: proposal
change: native-fixture-subprocess-reduction-01m95cdb6t8ttsp441r0rb5cpm
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/237
---

# Reduce fixture subprocess spawns on native runners

## Why

Repeated process startup adds cost to the macOS and Windows fixtures that replay sealed reviews, gates and Git lineage. The largest suites already use exported command functions for many checks, so the remaining launches need to be identified before changing their execution paths.

## What Changes

- Reuse existing in-process exports for repeated fixture operations where the same code, inputs and assertions can run under the same isolation.
- Preserve real-process success and failure smoke tests for the packaged entrypoints and native lifecycle checks.
- Compare spawn counts, wall times and aggregate V8 coverage on matching native runners.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-delivery-portability` gains requirements for fixture process reduction and evidence parity.

## Impact

The four named test suites and four shared helpers are in scope. Production code, CLI contracts and dependencies remain compatible. The Phase 1 grant ends at the local plan commit. Implementation, external measurement, and publication each require applicable authority.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Reduce subprocess launches in the four target native fixture suites and verify equivalent coverage, custody and packaged CLI behavior on the exact candidate.",
  "scope": [
    "tests/item55-pr-fix-lineage.test.mjs",
    "tests/protected-finish.test.mjs",
    "tests/delivery-runtime.test.mjs",
    "tests/review-direct.test.mjs",
    "tests/delivery-runtime-fixtures.mjs",
    "tests/delivery-runtime-setup.mjs",
    "tests/review-direct-fixture.mjs",
    "tests/git-fixture-template.mjs",
    "openspec/specs/native-delivery-portability/spec.md"
  ],
  "invariants": [
    "Preserve all behavioral and security assertions, including exact-head, sealed evidence, and private home, temp and Git configuration checks.",
    "Keep a positive and negative real-process smoke assertion for every packaged CLI entrypoint, and keep real gates, native supervision and settlement where they are under test.",
    "Aggregate V8 line, branch and function coverage each meets or exceeds baseline with matching scope and instrumentation.",
    "Preserve the complete inventory, serial path, skip guards and reasons, native concurrency and scratch-volume selection."
  ],
  "nonGoals": [
    "Changes to production entrypoints, .github/workflows/ci.yml, tests/ci-supply-chain.test.mjs, Windows Defender exclusions, or fixture splitting.",
    "Push, PR, integration, protected finish, issue mutation and ungranted external measurement runs."
  ],
  "adaptableAssumptions": [
    "The highest-value removable launch can differ by platform. Retain a process whenever in-process execution would change its custody or evidence semantics.",
    "Reuse existing fixture-local or immutable template data only where identity and isolation remain equivalent."
  ],
  "acceptance": [
    "Comparable macOS and Windows baseline and candidate runs show fewer fixture spawns and report total wall time and the five slowest suites plus the named outliers.",
    "Full inventory, build, strict OpenSpec validation and issue metadata gates pass. CLI smoke and positive and negative custody controls remain assertively covered.",
    "Independent exact-candidate review verifies assertion parity, coverage, scope and the measured result."
  ],
  "gates": [
    [
      "npm",
      "test"
    ],
    [
      "npm",
      "run",
      "build"
    ],
    [
      "openspec",
      "validate",
      "--all",
      "--strict"
    ],
    [
      "npm",
      "run",
      "validate:openspec",
      "--",
      "--require-issue"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Stop at the granted local candidate boundary or on material drift, custody or coverage regression, unavailable authorized measurement, or exhausted grant. Phase 1 authorizes only the plan commit."
  },
  "budgets": {
    "minutes": 30,
    "corrections": 2
  }
}
```

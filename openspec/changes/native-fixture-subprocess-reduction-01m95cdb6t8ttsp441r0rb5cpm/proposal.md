---
metadata_version: 1
artifact: proposal
change: native-fixture-subprocess-reduction-01m95cdb6t8ttsp441r0rb5cpm
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/237
---

# Reduce fixture subprocess spawns on native runners

## Why

Repeated process startup adds cost to the macOS and Windows fixtures that replay sealed reviews, gates and Git lineage. The Windows forged-gate case initiated 9,342 Git processes from its test worker, including 9,277 through production verification code.

## What Changes

- Reuse existing in-process exports for repeated fixture operations where the same code, inputs and assertions can run under the same isolation.
- Under operator decision E1 of 2026-12-06, batch bounded production Git reads in the four named OpenSpec delivery scripts while preserving live custody and topology checks.
- Preserve real-process success and failure smoke tests for the packaged entrypoints and native lifecycle checks.
- Require materially lower full-suite wall time on matching macOS and Windows runners and verify aggregate V8 coverage parity.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `native-delivery-portability` gains requirements for fixture process reduction and evidence parity.

## Impact

The four test suites, four fixture helpers and four production Git-inspection scripts in the contract are in scope. Existing CLI options, output, evidence formats and dependencies stay compatible. The Phase 1 grant ends at the local plan commit. Implementation, external measurement and publication each require applicable authority.

Under `AGENTS.md`, the four bundled `openspec-delivery/scripts/` changes carry nine mechanical patch-version companions: `skills/software-development/openspec-delivery/SKILL.md`, `.claude-plugin/marketplace.json`, `README.md`, `docs/claude-installation.md`, `docs/openspec-installation.md`, `docs/openspec-workflow.md`, `docs/worker-runtime.md`, `tests/claude-packaging.test.mjs`, `tests/well-known-skills.test.mjs`. Separately authorized hosted CI measurement runs are outside the 120-minute local implementation budget.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver materially lower full-suite wall time on macOS and Windows on the same runner class as each baseline by reducing fixture launches and batching production Git inspection, with equivalent coverage, custody and packaged CLI behavior on the exact candidate.",
  "scope": [
    "tests/item55-pr-fix-lineage.test.mjs",
    "tests/protected-finish.test.mjs",
    "tests/delivery-runtime.test.mjs",
    "tests/review-direct.test.mjs",
    "tests/delivery-runtime-fixtures.mjs",
    "tests/delivery-runtime-setup.mjs",
    "tests/review-direct-fixture.mjs",
    "tests/git-fixture-template.mjs",
    "skills/software-development/openspec-delivery/scripts/git-environment.mjs",
    "skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs",
    "skills/software-development/openspec-delivery/scripts/change-guard.mjs",
    "skills/software-development/openspec-delivery/scripts/change-workspace.mjs",
    "skills/software-development/openspec-delivery/SKILL.md",
    ".claude-plugin/marketplace.json",
    "README.md",
    "docs/claude-installation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "openspec/specs/native-delivery-portability/spec.md"
  ],
  "invariants": [
    "Preserve all behavioral and security assertions, including exact-head, sealed evidence, and private home, temp and Git configuration checks.",
    "Preserve all live ACL, canonical-root, symlink, traversal, mutable Git topology and exact-head checks and rejection of forged gates and replayed evidence. Only immutable reads may share results within one verification invocation.",
    "Keep a positive and negative real-process smoke assertion for every packaged CLI entrypoint, and keep real gates, native supervision and settlement where they are under test.",
    "Aggregate V8 line, branch and function coverage each meets or exceeds baseline with matching scope and instrumentation.",
    "Preserve the complete inventory, serial path, skip guards and reasons, native concurrency and scratch-volume selection."
  ],
  "nonGoals": [
    "Changes to public CLI contracts, production scripts outside the named list, .github/workflows/ci.yml, tests/ci-supply-chain.test.mjs, Windows Defender exclusions, or fixture splitting.",
    "Push, PR, integration, protected finish, issue mutation and ungranted external measurement runs."
  ],
  "adaptableAssumptions": [
    "The highest-value removable launch can differ by platform. Retain a process whenever in-process execution would change its custody or evidence semantics.",
    "Reuse existing fixture-local or immutable template data only where identity and isolation remain equivalent."
  ],
  "acceptance": [
    "At least three matched baseline and candidate samples on the same runner class per OS show at least 5% lower median full npm test wall time on both macOS and Windows. Report spawn counts by executable for each of the seven cold-inventory fixtures, including or explicitly accounting for CLI descendants. On each OS the combined spawn count must be strictly lower than baseline and no individual fixture may increase. Report matched wall times, the five slowest suites and all seven fixture durations. A fixture spawn-count increase or unchanged, regressed or immaterial wall time on either OS blocks credit.",
    "Full inventory, npm test -- --serial, build, strict OpenSpec validation and issue metadata gates pass. Run npm test -- --experimental-test-coverage on baseline and candidate separately on Windows, macOS and Linux with matching filters and tooling. On each host compare unrounded aggregate V8 line, branch and function ratios from retained counts and require each candidate ratio to meet or exceed that host's baseline. Retain the CLI smoke and positive and negative custody controls.",
    "Independent exact-candidate review verifies assertion parity, coverage, scope and the measured result."
  ],
  "gates": [
    [
      "npm",
      "test"
    ],
    [
      "npm",
      "test",
      "--",
      "--serial"
    ],
    [
      "npm",
      "test",
      "--",
      "--experimental-test-coverage"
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
    "stop": "Stop at the granted local candidate boundary, on unchanged, regressed or immaterial wall time on either host, an out-of-scope blocker, material drift, lost custody or coverage, unavailable authorized measurement, or exhausted grant. Phase 1 authorizes only the plan commit."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 2
  }
}
```

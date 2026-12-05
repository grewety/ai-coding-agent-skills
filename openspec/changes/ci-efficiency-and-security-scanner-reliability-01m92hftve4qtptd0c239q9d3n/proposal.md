---
metadata_version: 1
artifact: proposal
change: ci-efficiency-and-security-scanner-reliability-01m92hftve4qtptd0c239q9d3n
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/197
---

# CI efficiency and security scanner reliability

## Why

Branch pushes to open pull requests start two copies of the three-OS verification workflow, and superseded runs can continue occupying runners. The release scanner also fails to import Hermes sibling modules when the checkout is selected through `HERMES_SOURCE` alone.

## What Changes

- Verify pull requests and pushes to `main`. Cancel superseded work for the same pull request and preserve each post-merge verification run.
- Resolve scanner imports from the selected trusted Hermes checkout even when another `tools` package is installed or cached. Exercise both supported checkout selectors without a populated `PYTHONPATH`.
- Record the trigger and cancellation contract in the GitHub contributor guide and add workflow and scanner regression checks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `ci-supply-chain` covers the verification event and cancellation policy and the trusted local scan invocation.

## Impact

The workflow, its contributor guide, the local scanner script, the two existing test files, and the CI capability spec are in scope. Linux continues to run the full suite. macOS and Windows continue to run the portable suite. All three runners retain the Node 22 build and the required aggregate `verify` check.

## Goal Contract

Phase 1 ends at the independently reviewed plan-only freeze. The bounds below apply only after separate exact approval and a local execution grant. Protected publication requires separate finish authority.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Eliminate duplicate 3-OS GitHub Actions CI runs and stale-run runner queueing on PR branch pushes, and fix `scripts/check-skill-security.py` so `HERMES_SOURCE=... npm run test:security` resolves Hermes's `tools.*` imports reliably without requiring a redundant `PYTHONPATH`—giving every parallel PR in this wave and future waves faster CI turnaround and reliable shift-left security checks.",
  "scope": [
    ".github/workflows/ci.yml",
    ".github/AGENTS.md",
    "scripts/check-skill-security.py",
    "openspec/specs/ci-supply-chain/spec.md",
    "tests/ci-supply-chain.test.mjs",
    "tests/security_scan_test.py"
  ],
  "invariants": [
    "Preserve full 40-character action SHA pinning, `persist-credentials: false`, `contents: read`, the required `verify` check-run name, and fail-closed Hermes scanner validation.",
    "Keep edits out of `skills/**` and `parallel_companions`.",
    "Keep machine-local paths, usernames, and private host configuration out of tracked files."
  ],
  "nonGoals": [
    "Expanding the macOS and Windows test jobs beyond `npm test -- --portable`.",
    "Changing the review ledger or the OpenSpec delivery, wiki sync, Orca, or Herdr skill packages."
  ],
  "adaptableAssumptions": [
    "The PR concurrency key and import-path scoping helper may vary within the trigger, isolation, and fail-closed requirements."
  ],
  "acceptance": [
    "Offline workflow checks prove main-only pushes, unrestricted pull-request verification, PR-scoped cancellation, distinct main run groups, the existing three-runner commands, and aggregate verify semantics. Existing SHA, checkout, and permission guards remain in force.",
    "Synthetic checkouts prove both HERMES_SOURCE and --hermes-source resolve tools.skills_guard_credentials with PYTHONPATH unset or empty. Distinguishable helpers verify selected-checkout origin and restoration of import state with ambient or cached modules. A missing selected helper fails closed. The trusted real scanner passes the complete release gate with PYTHONPATH unset.",
    "Promote the ci-supply-chain delta with current-spec identity. Retain passing exact-candidate gates and an independent zero-waiver review before checking the local outcome."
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
    ],
    [
      "npm",
      "run",
      "test:security"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "After separate exact approval and local grant, stop at verified local finish readiness before publication. Stop sooner on failed gates or review, exhausted authority, or material scope drift."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 2
  }
}
```

The release scan gate uses an operator-selected trusted Hermes checkout supplied through `HERMES_SOURCE`, a compatible Python runtime, and an unset `PYTHONPATH`. Capture the full repository suite on Linux and preserve the portable suite on macOS and Windows.

---
metadata_version: 1
artifact: proposal
change: wave-cli-error-01maqtbb00rknyg850n0fz0dk8
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1072
---

# Prevent avoidable delivery wave failures

## Why

Archive instructions disable a dependency link that Git now ignores. On WSL2 a group-writable state or cache base can fail protected finish after dispatch. Under concurrent load on a mounted Windows checkout, the metadata gate also hit its 20-second deadline. Each interruption costs an operator a diagnosis during an active wave.

## What Changes

- Align wiki closeout and Supervisor instructions with linked archive dependencies.
- Report unsafe active XDG bases during read-only readiness before dispatch.
- Profile metadata traversal and give that candidate check the build check's bounded default.
- Ship matching patch versions, documentation and regression coverage.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` checks private storage at admission and explains archive setup.
- `release-train-supervision` specifies the candidate deadline and consistent archive guidance.

## Impact

scope_specs: delivery-wiki, release-train-supervision

The first nine contract paths are primary scope_paths. The remaining parallel_companions permit only synchronized packaging, guidance and test changes. Preserve unrelated edits. No CLI syntax or installation route changes.

Phase 1 stops at uncommitted plan-ready. The contract describes a proposed later ceiling. Only accepted charter-v1 review, an approved frozen plan and a separate bounded grant can enable implementation or previewed local commits. Stop on material drift, missing custody, exhausted budgets or unclear authority. Protected finish remains separate.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Prevent avoidable wave failures during host admission, candidate validation and archive preparation.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/references/closeout.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-env-probe-host.mjs",
    "skills/delivery-operations/release-train-supervisor/references/cli-efficiency.md",
    "scripts/check-candidate.mjs",
    "scripts/validate-openspec-metadata.mjs",
    "tests/documentation.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/check-candidate.test.mjs",
    "tests/openspec-metadata.test.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "scripts/AGENTS.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/release-notes.test.mjs"
  ],
  "invariants": [
    "Keep archive scope enforcement and full issue-required metadata validation. Preserve explicit timeouts and failure reporting.",
    "Read permissions without changing host state or exposing private paths. Preserve Windows and unset defaults.",
    "Keep the delivery-operations AGENTS.md chain below 24576 bytes. Leave fixture durations, shards and current specs untouched."
  ],
  "nonGoals": [
    "No dependency policy changes, permission repairs, wider gate defaults or new dependencies.",
    "No installed profile edits, external runs, publication, integration, archive or release."
  ],
  "adaptableAssumptions": [
    "Use the existing host readiness path. Profiling may justify safe I/O reductions within the validator while preserving deterministic coverage."
  ],
  "acceptance": [
    "Both archive guides explain automatic linking when available and explicit --link-node-modules. Documentation tests reject the stale workaround.",
    "On POSIX, active XDG state and cache bases at 0775 block readiness with actionable 0700 diagnostics. Secure bases pass this check.",
    "Record filesystem timing evidence and verify a bounded metadata default of 60000 ms, explicit overrides and fail-closed invalid input.",
    "Synchronize wiki-delivery-sync and @grewety/delivery-wiki 1.39.7, release-train-supervisor 1.31.4 and delivery-operations 1.49.6 across packages, guides and tests."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/documentation.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/check-candidate.test.mjs",
      "tests/openspec-metadata.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/protected-finish.test.mjs"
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
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "finish-ready"
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```

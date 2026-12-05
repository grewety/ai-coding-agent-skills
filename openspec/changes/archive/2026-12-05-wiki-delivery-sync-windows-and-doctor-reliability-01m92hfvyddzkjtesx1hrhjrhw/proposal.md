---
metadata_version: 1
artifact: proposal
change: wiki-delivery-sync-windows-and-doctor-reliability-01m92hfvyddzkjtesx1hrhjrhw
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/199
---

# Proposal

## Why

Windows short checkout paths can fail wiki binding verification for a valid Git root. Doctor also reports intentionally skipped GitHub authentication as a warning, and readiness lint can mistake a shared category contract file for a skill package.

## What Changes

- Verify equivalent native Windows short and long checkout paths while preserving custody and Git identity checks.
- Report the skipped offline GitHub CLI check and verify that `doctor --help` and `reconcile --help` advertise `--online`. Preserve success and actionable failure reporting for online doctor.
- Exclude category-level files from readiness lint's skill package grouping and preserve actual skill and capability conflict reporting.
- Synchronize the canonical wiki skill, npm CLI, starter vault, delivery-operations marketplace bundle, changelog, documentation, and packaging regression tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` covers native checkout identity, offline doctor reporting, online help, and readiness lint.

## Impact

The scoped paths are listed in the Goal Contract. Existing vaults and private bindings remain compatible, and generated distributions continue to use the canonical skill files. Local delivery and protected finish require their own grants. After verified shipment, separately authorized closeout can sync the runtime and align `scripts/wiki.test.mjs` in the companion wiki repository.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make wiki-delivery-sync and @grewety/delivery-wiki reliable for native Windows 8.3 checkout bindings and offline doctor preflight, including accurate GitHub CLI reporting, online help parity, and readiness lint that correctly handles category-level parallel companions.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync",
    "skills/delivery-operations/AGENTS.md",
    "packages/delivery-wiki-cli",
    "openspec/specs/delivery-wiki",
    "CHANGELOG.md",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "README.md",
    "AGENTS.md",
    ".claude-plugin/marketplace.json",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs"
  ],
  "invariants": [
    "Without --online, doctor must not spawn gh or make network calls. With --online, it must surface real gh authentication failures.",
    "Preserve fail-closed symlink and junction refusal, canonical checkout identity verification, and private binding checks on Linux, macOS, and Windows.",
    "Keep the wiki skill scripts as the sole canonical runtime source for the npm package and starter ZIPs. Require addedFindings: 0 in the Hermes skills-guard comparison.",
    "Keep tracked files free of machine-local paths, usernames, and private host configuration."
  ],
  "nonGoals": [
    "Defaulting doctor to online mode.",
    "Modifying release-train-supervisor, openspec-delivery, autonomous-implementation-review, or .github/workflows/ci.yml.",
    "Updating the separate companion wiki repository during local delivery. Sync its runtime and align scripts/wiki.test.mjs after shipment under separate authority."
  ],
  "adaptableAssumptions": [
    "The current standalone help strings already list --online. Verify that both subcommands dispatch to those strings through the standalone and packaged entry points, and update only gaps.",
    "An 8.3 alias may be unavailable on a Windows fixture volume. Report an unavailable native alias explicitly and retain deterministic canonicalization and custody coverage."
  ],
  "acceptance": [
    "A bound checkout using an available Windows 8.3 alias resolves to the same Git root and expected origin as its long path. Junctions, symlinks, mismatched origins and nested checkout paths remain rejected.",
    "Offline doctor reports a skipped gh check and directs operators to --online without invoking gh. Controlled online checks cover success and real failures. Doctor and reconcile subcommand help advertise --online.",
    "Parallel next briefs sharing a category contract file do not trigger a false skill overlap. True skill and capability overlaps and unsafe scopes remain visible.",
    "The wiki skill, npm package, starter vault, delivery-operations bundle, release notes and affected documentation agree on the patch and package contents. Hermes reports zero added findings."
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
    "stop": "Exact local candidate accepted and finish-ready, or the approved local authority or budget is exhausted."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 2
  }
}
```

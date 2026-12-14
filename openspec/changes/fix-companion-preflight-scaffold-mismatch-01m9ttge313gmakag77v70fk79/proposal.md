---
metadata_version: 1
artifact: proposal
change: fix-companion-preflight-scaffold-mismatch-01m9ttge313gmakag77v70fk79
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/972
---

## Why

Root `AGENTS.md` declares the wiki scaffold as a companion of its own package. Preflight rejects every path under `skills/` before selecting packages, so even unrelated discovery can fail with `Invalid companion package declaration`.

## What Changes

- Accept explicitly declared files beneath the exact owning package while preserving all other ownership, file and mechanical proof checks.
- Exercise the live declaration and negative cases in the existing preflight suite.
- Align OpenSpec Delivery and its core bundle at 1.29.1 across distribution metadata, documentation and tests.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-preflight-and-parity` defines the ownership boundary for Mechanical companion preflight.

## Impact

The Goal Contract expands the brief's three `scope_paths` to 23 paths. Editing the packaged `delivery-preflight.mjs` triggers the authorized 1.29.1 updates for `openspec-delivery` and `openspec-development`. These account for 19 additional paths covering mechanical companion pins, harness manifests, release notes, guidance and parity tests. The remaining addition, `tests/delivery-preflight.test.mjs`, already houses the companion regression suite.

The delta targets `delivery-preflight-and-parity` because it owns the `Mechanical companion preflight` requirement. The brief's `openspec-planning-and-freeze` capability governs planning and approval rules, which remain unchanged.

Keep the declaration format, existing external companions, CLI, dependencies and approval process compatible. Leave the wiki package and planning policy unchanged. Step A authorizes a validated draft commit and private handover only. The proposed Goal-First contract grants no implementation authority. Retain the tighter applicable limits, including 120 minutes, 12 reviews, 20 cumulative packets and four rounds. The host's unlimited setting cannot override integrated token ceilings.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Discover the declared wiki scaffold within its owning package without widening mechanical edit authority and synchronize OpenSpec Delivery and openspec-development at 1.29.1.",
  "scope": [
    "skills/software-development/openspec-delivery/scripts/delivery-preflight.mjs",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/AGENTS.md",
    "AGENTS.md",
    ".claude-plugin/marketplace.json",
    "plugin.json",
    ".codex-plugin/plugin.json",
    ".agents/plugins/marketplace.json",
    ".cursor-plugin/marketplace.json",
    ".cursor-plugin/plugin.json",
    "README.md",
    "CHANGELOG.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "tests/delivery-preflight.test.mjs",
    "tests/openspec-delivery.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Trust only the integrated declaration. Reject cross-package companions, openspec/changes paths, traversal, missing or non-regular selected files and unverified edits. Preserve exact assertion, version, inventory and catalog checks.",
    "Keep delivery SKILL.md at 30008 UTF-8 bytes and root AGENTS.md at 30342 bytes with version-only substitutions. Keep delivery-preflight.mjs below 46000 bytes and the delivery package at most 46 files.",
    "Preserve the companion marker and governance. Limit edits outside preflight and its regression tests to affected release pins, notes and parity checks."
  ],
  "nonGoals": [
    "No wiki source, profile, tokenQualification, approval policy, current spec or unrelated bundle changes. No new test suite, remote publication or integration."
  ],
  "adaptableAssumptions": [],
  "acceptance": [
    "Live wiki discovery returns its declared scripts/scaffold.mjs and unrelated scope excludes it. Existing external companions remain supported.",
    "Offline regressions prove owner boundaries, reserved path and file checks, and refusal of unsupported edits including self-authorization through SKILL.md.",
    "Both core versions advance from 1.29.0 to 1.29.1 with matching manifests and current guidance. All gates pass with zero candidate failures, warnings and headroomAlerts and independent acceptance of the exact candidate."
  ],
  "gates": [
    ["node", "--test", "tests/delivery-preflight.test.mjs", "tests/openspec-delivery.test.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs", "tests/release-notes.test.mjs", "tests/documentation.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"],
    ["npm", "run", "check:candidate", "--", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {
    "commits": true,
    "stop": "Require accepted charter review, exact frozen approval and a separate bounded local grant before implementation. Stop on drift, missing evidence, exhausted limits or local finish readiness."
  },
  "budgets": {"minutes": 120, "corrections": 4}
}
```

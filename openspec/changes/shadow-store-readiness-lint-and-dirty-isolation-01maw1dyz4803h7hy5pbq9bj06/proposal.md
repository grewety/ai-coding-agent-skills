---
metadata_version: 1
artifact: proposal
change: shadow-store-readiness-lint-and-dirty-isolation-01maw1dyz4803h7hy5pbq9bj06
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1097
---

# Project-specific wiki readiness and planning

## Why

A Next brief can name an existing capability and still trigger a missing-scope warning when the vault owns the spec. One project's unfinished brief move also prevents another project from reading its own wave plan.

## What Changes

- Resolve declared capabilities against the verified project store and report genuine gaps.
- Let read-only `wave-plan --project <name>` report unrelated dirty sibling paths as warnings. Identify blocking files by relative path.
- Test the isolation boundary and synchronize release pins and operator guidance.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` defines store-aware scope lint and when sibling edits permit project planning.

## Impact

Keep existing flags and clean output compatible. Add structured diagnostics only when applicable. No migration is required.

Phase 1 covers only `openspec/changes/shadow-store-readiness-lint-and-dirty-isolation-01maw1dyz4803h7hy5pbq9bj06/**`. Leave the plan uncommitted for Supervisor charter-v1 review. The contract below describes later local work contingent on exact approval and a separate bounded `approve and run` grant. Stop on material drift, uncertain custody or exhausted budgets. Protected finish remains separate.

The first 17 scope entries cover the exclusive implementation, tests and spec promotion. Preserve parallel edits in the remaining shared companions on rebase and revalidate the combined candidate. The current spec changes only at authorized promotion.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Authoritative capability checks",
      "Read-only sibling isolation",
      "Compatibility and release evidence"
    ],
    "boundaries": [
      "Read-only sandbox cannot execute shell commands or rehash external files",
      "Phase 1 is planning only"
    ],
    "tasks": [
      "1.1"
    ],
    "gates": [
      "Affected suites",
      "Build",
      "Strict OpenSpec",
      "Issue metadata",
      "Candidate"
    ]
  }
}
```

Integrated ceilings are 1,000,000 tokens per invocation, 10,000,000 per run and 20,000,000 per change, with at most 4 rounds, 20 packets and 120 minutes. Stricter remaining limits apply.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make project wave planning reliable when specs live outside the product and siblings have unfinished vault edits.",
  "scope": [
    "openspec/specs/delivery-wiki/spec.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-overlap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "packages/delivery-wiki-cli/package.json",
    "tests/delivery-operations-fixture.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "docs/delivery-operations.md",
    "docs/claude-installation.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Use verified store ownership, preserve standard project checks and fail closed on unsafe or uncertain evidence.",
    "Limit the new sibling exception to explicitly scoped read-only wave planning. Keep target, shared, product and unclassified dirt blocking there. Preserve all other callers’ existing checks.",
    "Never alter sibling work or disclose machine-local roots. Preserve checkout, binding, overlap, lease and dispatch checks.",
    "Keep scripts within 900 lines and 50000 bytes. Limit delivery-wiki net growth to 1600 bytes and total size to 45000 bytes."
  ],
  "nonGoals": [
    "Changes under skills/delivery-operations/release-train-supervisor/**, new store registration or changes to command authority.",
    "Live vault or profile edits, external runs, push, publication, integration and archive during local execution."
  ],
  "adaptableAssumptions": [
    "Reuse the existing guard and place new helpers in the scoped runtime and overlap modules. Adjust internal plumbing within scope to preserve headroom."
  ],
  "acceptance": [
    "Doctor and wave-plan lint agree on present and missing capabilities in each verified store, reject uncertain ownership and ignore misleading mirrors.",
    "A sibling brief move permits scoped planning with exact relative warnings in text and JSON even without lint. Mixed, target, shared and product edits block with exact diagnostics. Vault-wide wave-plan and reconcile retain full primary checks with exact relative paths. Keep wiki-check and transition checks unchanged.",
    "Explain sibling-only warnings for --project and strict vault-wide checks in wave-plan help.",
    "Synchronize wiki skill, scaffold and CLI 1.39.13, delivery-operations bundle 1.49.15, affected guides, changelog and regression assertions."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-wave-train.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/documentation.test.mjs"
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

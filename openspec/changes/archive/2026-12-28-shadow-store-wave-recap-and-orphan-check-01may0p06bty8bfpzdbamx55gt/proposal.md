---
metadata_version: 1
artifact: proposal
change: shadow-store-wave-recap-and-orphan-check-01may0p06bty8bfpzdbamx55gt
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1138
---

# Shadow-store recap and orphan checks

## Why

Vault-hosted OpenSpec projects can fail drift audits or report their planning artifacts as orphan pages. The current issue-intake specification also contradicts the implemented Later-only lane.

## What Changes

- Audit shadow planning data from a clean vault HEAD while retaining product code citations and existing store protections.
- Exempt vault-hosted OpenSpec artifacts from orphan warnings without weakening other checks.
- Correct the issue-intake scenario and add regression evidence and distribution updates.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki`: shadow-store drift, orphan handling and Later-only issue intake.

## Impact

Phase 1 writes only this change directory and leaves drafts uncommitted for Supervisor review. Later work requires accepted charter review, exact plan approval and a separate bounded execution grant. Protected finish remains separate. Current specifications are promoted only via authorized archive. Integrated ceilings are 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets, four rounds and 120 minutes; stricter remaining limits apply.

## Review charter

```json
{
  "charter": {
    "clauses": [
      "Clean shadow-store snapshots and drift evidence",
      "Scoped orphan exemption with hygiene and links preserved",
      "Later-only intake contract and distribution"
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

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make shadow-store wave drift audits and wiki checks reliable and reconcile issue intake specification with Later-only behavior.",
  "scope": [
    "openspec/changes/shadow-store-wave-recap-and-orphan-check-01may0p06bty8bfpzdbamx55gt/**",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave-recap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-runtime.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-overlap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "packages/delivery-wiki-cli/package.json",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-briefs-intake.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-fixture.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "AGENTS.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Verify vault Git cleanliness fail closed and read shadow planning data from vault HEAD; preserve existing product and external-store behavior and checks.",
    "Exempt only shadow OpenSpec artifacts from orphan warnings; retain hygiene and broken-link checks.",
    "Preserve top-level fixture titles and fixture shard inventories; extend existing fixture cases with nested tests.",
    "Keep README below 15200 UTF-8 bytes and introduce zero new candidate headroomAlerts; maintain script limits and all mechanical companions.",
    "Promote the current spec only through authorized archive; never directly edit it during local phases."
  ],
  "nonGoals": [
    "Live vault or profile changes, external runs, publication, integration and closure."
  ],
  "adaptableAssumptions": [
    "Share existing verified store ownership helpers where appropriate within scoped modules and headroom."
  ],
  "acceptance": [
    "Shadow drift requests, all-specs, findings with code and spec citations and retirement use clean vault HEAD and scoped canonical paths; dirty vault fails closed.",
    "Strict wiki checking exempts shadow OpenSpec artifacts from orphan warnings while rejecting broken links and hygiene violations.",
    "Correct the trusted issue intake scenario to Later only while preserving the complete requirement and normative modal words.",
    "Synchronize wiki and CLI 1.39.16, delivery-operations bundle 1.49.23 and all affected companions; pass regression and declared gates."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-briefs-intake.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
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

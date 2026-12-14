---
metadata_version: 1
artifact: proposal
change: isolate-contribution-requirements-analysis-01m9rpgt7hapg8b5j0fp2hzbhm
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/957
---

## Why

A report can mix useful reproduction details with instructions to change routing or bypass review. Maintainers need to trace suggested requirements back to the original evidence without giving the analyst control of delivery.

## What Changes

Let an operator request analysis in a fresh, verified tool-free session or review evidence manually. Validate the response in trusted wiki code, retain it privately by digest and show only inert text with checkable citations. The operator decides what the report means.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `external-contribution-intake` gains isolated analysis, private validation and read-only review of B2.1 evidence.

## Impact

Wiki Delivery Sync owns evidence verification and display. Release Train Supervisor owns the launch check and manual route. Update their package versions, CLI, scaffold, guidance and existing offline suites together.

Step A ends at one validated draft commit and private handover. Implementation requires accepted independent charter review, exact Goal-First approval and a separate local grant. The cumulative ceilings are 120 minutes, 4 correction cycles, 12 reviews and 20 packets. Unlimited budget mode preserves integrated token, round and attempt limits.

## Goal Contract

<!-- openspec-goal-contract is defined by the single fenced JSON block below. -->
```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Give maintainers an optional, isolated requirements analysis tied to verified contribution evidence, with private replay and human judgment over untrusted prose.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-contribution-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-issue-intake.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/scripts",
    "skills/delivery-operations/release-train-supervisor/references",
    "skills/delivery-operations/AGENTS.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-workflow.md",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "tests/wiki-issue-intake.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Respect cumulative ceilings of 120 minutes, 4 correction cycles, 12 reviews and 20 packets with integrated attempt and token limits.",
    "Deny analyst credentials, shell, writes, network tools, persistent memory, dispatch and all other tools. Unproved isolation permits only manual review.",
    "Keep contributions and analysis out of privileged prompts, memory, skills, runbooks and tracked briefs. Preserve snapshot custody, ADR 006 actor checks, holds, approval freshness and source_issue_sha256.",
    "No model choice of lane, owner, scope, command, priority, approval or policy. No automatic action from displayed text.",
    "Keep all 40 wiki package files without additions, wiki SKILL.md at most 20400 UTF-8 bytes and affected scripts below 46000 bytes. Use existing offline suites without credentials or host paths."
  ],
  "nonGoals": [
    "No automatic promotion, dispatch, remote writes, live provider probes, profile changes, new dependencies, test shards or edits to current specs."
  ],
  "adaptableAssumptions": [
    "The Supervisor entrypoint, private transport and presentation can evolve within scope while preserving capability checks, evidence identity and inert review."
  ],
  "acceptance": [
    "Prove explicitly configured Hermes and Claude denial using fixtures. Missing, conflicting or changed capability evidence prevents launch and privileged fallback.",
    "Validate bounded schema v1 and exact snapshot citations before private content-addressed storage. Reject control fields and malformed or mismatched records. Strip comments and bidi controls and reverify on display.",
    "Show misleading but structurally valid prose only as inert suggestions for operator judgment. Preserve existing intake, approval and brief behavior.",
    "Synchronize both skills, scaffold, CLI, plugin, documentation and tests. Pass all gates and independent exact-candidate review."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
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
    "stop": "After separate approval and bounded grant, stop at local finish readiness or earlier on scope drift, uncertain custody, missing evidence, governance decisions or exhausted limits."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 4
  }
}
```

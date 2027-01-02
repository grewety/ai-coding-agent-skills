---
metadata_version: 1
artifact: proposal
change: guardrail-docs-q5-audit-and-release-sync-01mbbemwqs6at5bv7ashscwk9h
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1335
---
# Proposal

## Why

Part A (#1329) changed candidate limits on 0ab0492b. Operators still encounter conflicting ceilings and lack a consistent way to distinguish a healthy wave from one with missing evidence. The affected packages also need coordinated release pins.

## What Changes

- Add the Guardrail Fitness Audit to Q5 and explain how a multi-change wave proves its remaining capacity.
- Align contributor instructions, installation and workflow guides, portable references and regression tests with the integrated limits.
- Stage synchronized skill, CLI and bundle patch versions with accurate historical attribution.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `release-train-driver-runtime` defines Q5 decisions and qualified CLI and package checks.
- `delivery-wiki` documents the single final wave pin in historical headroom provenance.
- `exclusive-worker-runtime` applies the 150-file ceiling to Windows parity checks.
- `intent-driven-adr` aligns compatibility limits for delivery, change guard and integration specs.

## Impact

Keep existing interfaces and version 1 records compatible. The four current specs in scope are archive destinations. The Operator retains freeze, implementation and finish authority. This draft grants no execution or review spend.

```json
{
  "charter": {
    "boundaries": ["Read-only sandbox cannot execute shell commands or rehash external files"],
    "maxMinutes": 120,
    "maxReviews": 12,
    "maxRounds": 4,
    "maxPackets": 20,
    "budget": {
      "schemaVersion": 2,
      "mode": "tokens",
      "maxInvocationTokens": 1000000,
      "maxRunTokens": 10000000,
      "maxChangeTokens": 20000000
    }
  }
}
```

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make Q5 decisions reproducible from retained wave evidence and align operator guidance, tests and patch releases with the integrated guardrails.",
  "scope": [
    "packages/delivery-wiki-cli/package.json",
    "plugin.json",
    ".claude-plugin/marketplace.json",
    ".agents/plugins/marketplace.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/marketplace.json",
    ".cursor-plugin/plugin.json",
    "CHANGELOG.md",
    "README.md",
    "scripts/AGENTS.md",
    "skills/AGENTS.md",
    "skills/autonomous-ai-agents/AGENTS.md",
    "skills/autonomous-ai-agents/autonomous-implementation-review/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "skills/delivery-operations/release-train-supervisor/SKILL.md",
    "skills/delivery-operations/release-train-supervisor/references/self-improvement-loop.md",
    "skills/delivery-operations/release-train-supervisor/references/wave-train.md",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/references/wave-friction.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/software-development/AGENTS.md",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/openspec-delivery/references/integration.md",
    "docs/claude-installation.md",
    "docs/claude-reviewer.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "tests/claude-packaging.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/documentation.test.mjs",
    "tests/harness-manifests.mjs",
    "tests/release-notes.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "openspec/specs/release-train-driver-runtime/spec.md",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/exclusive-worker-runtime/spec.md",
    "openspec/specs/intent-driven-adr/spec.md"
  ],
  "invariants": [
    "Preserve the introducing versions for #1317, #1318, #1301, #1330, #1173 and #1042 in CHANGELOG.md and tests/release-notes.test.mjs. Only #1329 and #1335 receive these guardrail patch attributions.",
    "Keep README.md at or below 16,000 UTF-8 bytes and 300 lines. Keep the cumulative AGENTS.md chain within 32,768 bytes. Preserve all hard failures and security checks.",
    "Keep all seven CommonMark list items with the audit nested under Q5, including manual waves. Preserve Q1 hosted CI timings, verified historical replay and existing authority.",
    "Require plugin mirror parity, byte-identical shared helpers and Hermes parity with zero AGENTS.md leaks from skills/ into published skill trees."
  ],
  "nonGoals": [
    "No Part A test changes except updating the expected skill_version at tests/delivery-operations-portfolio.test.mjs line 120 from 1.52.0 to 1.52.1.",
    "No Part A runtime, threshold, schema or CLI behavior changes. No current spec edits before archive, live installs, external runs, publication or workspace retirement under this grant."
  ],
  "adaptableAssumptions": [
    "If #1336 lands first with release-train-supervisor 1.40.0 and delivery-operations 1.73.0, reconcile parallel_companions on rebase and use 1.40.1 and 1.73.1 respectively. Preserve both changes and revalidate every mirror and fixture."
  ],
  "acceptance": [
    "Demonstrate Q5 evidence states, mixed-wave precedence, last-member pinning, separate earlier projections and legacy replay in isolated fixtures and guidance checks.",
    "Verify consistent warning and failure boundaries for package, script, spec, README, skill and instruction sizes across distribution and workflow guides.",
    "Verify the design pin matrix across all scoped packages, plugin mirrors, installation examples, release notes and companion tests. Retain native parity evidence."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/documentation.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-briefs-intake.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs"
    ],
    [
      "node",
      "--test",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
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
    "commits": false,
    "stop": "Stop at uncommitted draft for Supervisor charter-v1 review. Freeze and implementation each require further authority."
  },
  "budgets": {
    "minutes": 120,
    "corrections": 3
  }
}
```

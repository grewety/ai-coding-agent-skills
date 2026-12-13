---
metadata_version: 1
artifact: proposal
change: hindsight-scaffolding-01m9r0zvrgan0w6n21py9b0bw3
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/933
---

# Proposal

## Why

A shared agent profile can expose one project's episodic memory to another project or to a sealed review. Wiki onboarding needs a private, explicit way to select the bank and a public check for configuration leaks.

## What Changes

Provide opt-in Hindsight setup examples for Antigravity (agy), Hermes, Codex and Claude Code in new and upgraded wikis and bound product onboarding. Check tracked files for leaks. Preserve offline defaults and existing private bindings.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` governs private setup, role exclusions, routing and public hygiene.

## Impact

The Driver may freeze this plan locally. Implementation requires Supervisor charter-v1 review, matching approval and a separate bounded grant. Stop for drift, blocked gates or exhausted authority. The earlier of the remaining 90-minute budget and 2026-12-13T18:43:25Z governs. Retain the shared limits of 1M tokens per invocation or round, 10M per run, 20M per change, four rounds and twenty cumulative packets.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Offer isolated opt-in Hindsight snippets and catch tracked memory leaks in delivery-wiki for issue #933.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/templates/vault-local.md",
    "skills/delivery-operations/wiki-delivery-sync/templates/repository-local.md",
    "skills/delivery-operations/wiki-delivery-sync/templates/vault-agents.md",
    "skills/delivery-operations/wiki-delivery-sync/templates/repository-agents.md",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "AGENTS.md",
    ".claude-plugin/marketplace.json",
    "packages/delivery-wiki-cli/package.json",
    "CHANGELOG.md",
    "skills/delivery-operations/AGENTS.md",
    "README.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Only interactive product pairing at <hindsight-origin>/mcp/<repo-slug>/ and wiki Supervisors at <hindsight-origin>/mcp/ with X-Bank-Id: wiki-shared may opt in. Set memory_mode to tools, auto_recall and auto_retain to false.",
    "Fail closed for unknown roles or unsafe bindings. Autonomous Drivers and independent Reviewers get no external memory plugins or mounts. Exclude all reviewer memory, dialectic Honcho and global agy flat mounts.",
    "Keep real origins, secrets and local configuration private and ignored. Preserve approval, preview, baseline, ownership, path safety and unmanaged content.",
    "Keep wiki at most 42 files, SKILL.md at most 24000 bytes, scripts at most 50000 bytes with two-space indentation and projected delivery-wiki spec at most 36000 bytes.",
    "Parallel companions (root AGENTS.md, README.md and the four listed docs) may change only wiki 1.25.0 to 1.26.0 and operations 1.32.0 to 1.33.0 pin lines. Companion tests outside the two behavior suites change only version assertions."
  ],
  "nonGoals": [
    "No SDK, server or container management, live memory calls, installed profile changes, public config writes, docs restructuring, push, PR, integration, release or archive."
  ],
  "adaptableAssumptions": [
    "Use a local scaffold helper or equivalent opt-in snippet option within existing modules."
  ],
  "acceptance": [
    "Offline bootstrap and Supervisor fixtures prove safe defaults, upgrade preservation, separate product banks, shared Supervisor routing, role denials and local ignore coverage across all four host guides.",
    "Reject tracked HINDSIGHT_API_KEY, private memory origins, raw auth headers and .agents/plugins/local-memory/ artifacts without echoing secrets or flagging clean scaffolds.",
    "Synchronize wiki-delivery-sync and CLI 1.26.0 with delivery-operations 1.33.0 and pass all gates with zero candidate failures, warnings or headroom alerts."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-wave-train.mjs",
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
      "node",
      "scripts/check-candidate.mjs",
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
    "minutes": 90,
    "corrections": 3
  }
}
```

---
metadata_version: 1
artifact: proposal
change: wiki-delivery-sync-yaml-frontmatter-hardening-01m9w5v2p6yjxmqgpyz7r7abdr
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/988
---

## Why

A summary such as `Fix: retry #988` can break a YAML mapping or silently lose the issue number. The current reader can also return escape characters that the author never entered. Checks miss headers on ordinary notes.

## What Changes

Use the shared scalar formatter for logs, briefs, claim logs and Later briefs. Decode quoted values consistently and validate every vault Markdown header, including notes outside project lanes. Keep existing lists, dates and nulls readable.

## Capabilities

### Modified Capabilities

- `delivery-wiki` requires lossless scalar writes and vault-wide frontmatter checks.

## Impact

Update the portable wiki runtime, tests, guidance and matching distribution pins. Existing ambiguous headers will require manual correction. This step authorizes only the local plan commit. Implementation requires independent charter review, approval and a separate grant. Stop on scope drift, exhausted limits or unmet gates.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Preserve YAML-significant text through wiki log, Change Brief, claim log and Later brief generation and readback, and reject malformed or comment-truncated frontmatter throughout the vault.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-publication-evidence.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-wave-recap.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-check.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/AGENTS.md",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations-supervisor.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/delivery-operations-wave-train.mjs"
  ],
  "invariants": [
    "Keep existing list, approver, date and null semantics, Markdown bodies, path safety, private data boundaries and authorization checks.",
    "Keep the portable runtime dependency-free and synchronize wiki skill, scaffold and npm 1.32.3 with delivery-operations 1.40.4."
  ],
  "nonGoals": [
    "No vault migration, general YAML engine, installed profile changes, remote writes or publication."
  ],
  "adaptableAssumptions": [
    "Test placement within the scoped suites and internal validation helpers may vary."
  ],
  "acceptance": [
    "All four generators use formatYamlScalar and parseFrontmatter recovers the intended values exactly.",
    "Ordinary and strict checks identify invalid headers across the vault without leaking values or losing unrelated findings. Valid legacy fixtures and packaged starter vaults pass."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-briefs.test.mjs",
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
    "minutes": 30,
    "corrections": 3
  }
}
```

---
metadata_version: 1
artifact: proposal
change: effective-review-policy-resolver-01mb33xjajw7q9e08p75a7edr6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1236
---
# Proposal

## Why

Operators planning a review need to know which limits apply and what prior use has consumed. Reading the checkout can give the wrong answer when a branch changes its own policy or a frozen plan predates token accounting.

## What Changes

Add `delivery-cli.mjs policy-context --change <id> --phase <planning|execution|finish> --json`, a matching human view and command help. Report verified sources, effective ceilings and supported balances without starting a review.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-planning-and-freeze` gains read-only inspection of the policy bound to a draft or frozen plan.

## Impact

Preserve the existing guard command, historical USD plans, phase restrictions and approval checks. Coordinate the delivery skill and development plugin bump from 1.31.0 to 1.32.0. No new dependencies or external calls.

Phase 1 permits only uncommitted drafts, `openspec validate --all --strict`, `node scripts/validate-openspec-metadata.mjs --require-issue` and private handover. The gates below apply to future implementation. The brief records `github_issue: 1236` and standing maxima of 180 minutes, 12 reviews, 4 rounds and 20 packets. Its `budgetMode: "unlimited"` does not override integrated token limits. Three local corrections are proposed separately from review rounds.

## Scope

Exact brief `scope_paths` follow. Only the change directory is writable in this phase. The Goal Contract reserves native planning files to the planning inventory and uses a directory prefix without a trailing slash for scripts. The current spec is reserved for authorized promotion.

- `skills/software-development/openspec-delivery/scripts/`
- `skills/software-development/openspec-delivery/SKILL.md`
- `skills/software-development/openspec-delivery/references/delivery-policy.md`
- `skills/software-development/AGENTS.md`
- `openspec/specs/openspec-planning-and-freeze/spec.md`
- `openspec/changes/effective-review-policy-resolver-01mb33xjajw7q9e08p75a7edr6/**`
- `tests/openspec-policy-context.mjs`
- `tests/claude-packaging.test.mjs`
- `tests/well-known-skills.test.mjs`
- `tests/release-notes.test.mjs`
- `tests/documentation.test.mjs`
- `README.md`
- `AGENTS.md`
- `CHANGELOG.md`
- `.claude-plugin/marketplace.json`
- `plugin.json`
- `.codex-plugin/plugin.json`
- `.cursor-plugin/plugin.json`
- `.cursor-plugin/marketplace.json`
- `.agents/plugins/marketplace.json`
- `docs/environment-preparation.md`
- `docs/claude-installation.md`
- `docs/openspec-installation.md`
- `docs/openspec-workflow.md`
- `docs/worker-runtime.md`
- `docs/openspec-operator-runbook.md`

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Let operators inspect effective review limits, provenance and remaining allowances for one change and phase without taking action.",
  "scope": [
    "skills/software-development/openspec-delivery/scripts",
    "skills/software-development/openspec-delivery/SKILL.md",
    "skills/software-development/openspec-delivery/references/delivery-policy.md",
    "skills/software-development/AGENTS.md",
    "openspec/specs/openspec-planning-and-freeze/spec.md",
    "tests/openspec-policy-context.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "plugin.json",
    ".codex-plugin/plugin.json",
    ".cursor-plugin/plugin.json",
    ".cursor-plugin/marketplace.json",
    ".agents/plugins/marketplace.json",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/openspec-installation.md",
    "docs/openspec-workflow.md",
    "docs/worker-runtime.md",
    "docs/openspec-operator-runbook.md"
  ],
  "invariants": [
    "Read policy only at the verified integrated parent. Reject unmerged parents and ignore worktree markers.",
    "Never mutate state, confer authority, increase a ceiling or release a hold.",
    "Preserve historical USD accounting and the unchanged shared low-touch policy helper."
  ],
  "nonGoals": [
    "No reviewer launches, new grants, policy migrations, ledger repairs or changes to autonomous-implementation-review.",
    "No shard changes, installation, publication or current spec edits before authorized promotion."
  ],
  "adaptableAssumptions": [
    "Delivery-local helper boundaries and human formatting may vary within scope."
  ],
  "acceptance": [
    "Prove the planning, execution and finish projections for token, historical USD (including explicit review) and integrated unlimited parents with deterministic Git and spend fixtures.",
    "Check provenance, bounded allowances, invalid inputs, help, human and JSON parity and unchanged repository and private state.",
    "Import tests/openspec-policy-context.mjs through tests/documentation.test.mjs using plain node:test. Preserve the shard inventory.",
    "Ship openspec-delivery and openspec-development 1.32.0 together. Match the Claude marketplace version in plugin.json, .codex-plugin/plugin.json, .cursor-plugin/plugin.json, .cursor-plugin/marketplace.json and .agents/plugins/marketplace.json. Synchronize guides, companion checks, package inventory and release notes."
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
      "tests/openspec-delivery.test.mjs",
      "tests/delivery-preflight.test.mjs",
      "tests/low-touch-delivery.test.mjs",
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
      "check:candidate",
      "--",
      "--base",
      "origin/main",
      "--json"
    ]
  ],
  "localAuthority": {
    "commits": false,
    "stop": "Stop after draft validation and private handover. Require separate approval and grant to advance. Stop on material drift, uncertain custody, failed gates or exhausted limits."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 3
  }
}
```

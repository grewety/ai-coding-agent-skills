---
metadata_version: 1
artifact: proposal
change: wave-drift-265cb3573c9dd67cf893-01maqtbb000jn6qb608dq4m18y
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1075
---

# Complete the frontmatter of new wiki briefs

## Why

A freshly created brief can pass strict validation while omitting its stage, PR list, next action and worktree head. Readers cannot distinguish an intentionally empty value from an omitted field. The delivery-wiki scenario “Create and move a brief” already requires all four.

## What Changes

- Supply the missing defaults in the shared brief template and preserve lane-specific status and evidence.
- Test the generated header directly and check fresh files in all three intake lanes with the strict CLI.
- Update the wiki skill, CLI and operations bundle together with their documentation and version checks.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This corrects the implementation of an existing requirement. The change declares `skip_specs: true`.

## Impact

scope_specs: delivery-wiki

The first nine Goal Contract paths are primary scope_paths. The remaining parallel_companions are limited to mechanical synchronization. Existing briefs and CLI arguments stay compatible. Preserve historical changelog entries and limit the CLI manifest edit to its version.

Phase 1 stops uncommitted at plan-ready for Supervisor charter-v1 review. The proposed local authority applies only after matching approval and a separate bounded grant. Protected finish requires separate authorization. Respect 120 minutes, 1,000,000 tokens per invocation, 10,000,000 per run, 20,000,000 per change, 20 packets and four rounds.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Correct delivery-wiki/brief-new-omits-required-frontmatter so new briefs carry complete lifecycle metadata in every supported intake lane.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-transition.mjs",
    "skills/delivery-operations/wiki-delivery-sync/scripts/wiki-briefs.mjs",
    "tests/delivery-operations-briefs.test.mjs",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/release-notes.test.mjs",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs",
    "packages/delivery-wiki-cli/package.json",
    ".claude-plugin/marketplace.json",
    "CHANGELOG.md",
    "README.md",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/documentation.test.mjs"
  ],
  "invariants": [
    "Preserve one trusted mint, exclusive creation, lane restrictions, owner checks, manual evidence, contribution validation and move identity.",
    "Keep strict checks and fixture coverage intact. Leave fixture manifests and contributor files untouched and the delivery-operations contributor chain below 24576 bytes.",
    "Stop on material drift, ambiguous custody, missing authority or exhausted budget."
  ],
  "nonGoals": [
    "No migration, current or delta spec edits, checker changes or new intake lanes.",
    "No changes to release-train-supervisor 1.31.4, installed packages, external runs, publication, integration or release."
  ],
  "adaptableAssumptions": [
    "Field order and test placement within approved files may vary while preserving parsed values and strict assertions."
  ],
  "acceptance": [
    "Assert complete unique frontmatter on briefTemplate and fresh later, parked and contributed brief-new output. Each clean fixture passes wiki-check --strict without manual repairs.",
    "Preserve status brief for later and parked and contributed for validated submissions. Include stage brief, empty prs, actionable next_action, null worktree_head and github_issue, scope_specs none, UTC updated date and matching type, title, project, slug, change_id and lane.",
    "Synchronize wiki-delivery-sync and @grewety/delivery-wiki from 1.39.7 to 1.39.8 and delivery-operations from 1.49.6 to 1.49.7 across source, scaffold, manifests, release notes, guides and tests. Pass all gates."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/release-notes.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/documentation.test.mjs",
      "tests/delivery-operations-supervisor.test.mjs"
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

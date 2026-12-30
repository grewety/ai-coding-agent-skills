---
metadata_version: 1
artifact: proposal
change: local-structured-role-config-and-rotation-01mb33xhr64wmfesc5w6fbrwr1
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1235
---
# Private role settings for wiki session rotation

## Why

Operators can describe preferred models in Markdown, but rotation cannot reliably use that prose. A successor can start with ambient client defaults even when the operator recorded a different choice.

## What Changes

- Extend private project frontmatter with optional role settings and wiki discovery hints. Preserve both existing project encodings and free-form notes.
- Add validated `wiki.mjs local-config show|set`, doctor and env-probe checks. Use Supervisor settings for rotation with one-run model and effort overrides.
- Ship wiki-delivery-sync and @grewety/delivery-wiki 1.43.0 from 1.42.4 and delivery-operations 1.58.0 from 1.57.0. Reconcile concurrent bundle pins at rebase without overwriting independent changes.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki` gains private configuration management and deterministic Supervisor argument selection.
- `hermes-supervisor-dispatch` accepts the optional private sections while preserving product binding and wiki profile resolution.

## Impact

The exact scope_paths combine `openspec/changes/local-structured-role-config-and-rotation-01mb33xhr64wmfesc5w6fbrwr1/**` for planning with the Goal Contract scope below. The scripts directory covers its descendants. Both `tests/delivery-operations-wave-train.mjs` and `tests/wiki-oss-pr-lifecycle.mjs` pin 1.42.4. The latter also checks the exact runtimeNames inventory through `tests/delivery-operations-briefs-intake.test.mjs`. Keep release history intact and distinguish source versions from published releases.

## Verification and authority

Phase 1 permits only uncommitted drafts, `openspec validate --all --strict`, `node scripts/validate-openspec-metadata.mjs --require-issue` and private handover. No freeze, implementation, external runs, publication or closure. The later gates below require separate authority. Brief ceilings are 180 minutes, unlimited budget mode, 12 reviews, 4 rounds and 20 packets. The draft proposes four corrections within those limits.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Let operators manage private role preferences and rotate a Supervisor with predictable, validated launch arguments while preserving existing vaults.",
  "scope": [
    "skills/delivery-operations/wiki-delivery-sync/scripts",
    "skills/delivery-operations/wiki-delivery-sync/SKILL.md",
    "skills/delivery-operations/wiki-delivery-sync/references/local-environment-onboarding.md",
    "skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md",
    "skills/delivery-operations/wiki-delivery-sync/templates/vault-local.md",
    "skills/delivery-operations/AGENTS.md",
    "openspec/specs/delivery-wiki/spec.md",
    "openspec/specs/hermes-supervisor-dispatch/spec.md",
    "packages/delivery-wiki-cli/package.json",
    "tests/delivery-operations.test.mjs",
    "tests/delivery-operations-env-probe.test.mjs",
    "tests/delivery-operations-portfolio.test.mjs",
    "tests/wiki-bootstrap-installers.test.mjs",
    "tests/claude-packaging.test.mjs",
    "tests/well-known-skills.test.mjs",
    "tests/release-notes.test.mjs",
    "tests/documentation.test.mjs",
    "tests/delivery-operations-wave-train.mjs",
    "tests/wiki-oss-pr-lifecycle.mjs",
    "README.md",
    "AGENTS.md",
    "CHANGELOG.md",
    ".claude-plugin/marketplace.json",
    "docs/environment-preparation.md",
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/openspec-workflow.md"
  ],
  "invariants": [
    "Keep _meta/local.md ignored, untracked and owner-private. Never disclose private paths, credentials or note contents in diagnostics.",
    "Local settings confer no permission. Preserve project checks, policy, verified terminal custody, launch gates and remote authority boundaries.",
    "Preserve projects-only behavior, including platform overrides, and both unchanged record-io.mjs copies. Keep AGENTS.md changes to version pins only."
  ],
  "nonGoals": [
    "No release-train-supervisor edits, Driver or Reviewer dispatch changes, propagation, new agent qualification, prose migration or live installation changes.",
    "Reserve openspec/specs/delivery-wiki/spec.md and openspec/specs/hermes-supervisor-dispatch/spec.md for separately authorized archive promotion."
  ],
  "adaptableAssumptions": [
    "Module boundaries and fixture placement may vary within scope and measured package limits."
  ],
  "acceptance": [
    "Both legacy project forms survive role edits. Project updates preserve settings and Markdown. Doctor and env-probe reject malformed sections without disclosing values.",
    "Isolated CLI tests prove atomic private edits, refusal without mutation, validated show output and no fallback on unsafe input.",
    "Builder, rotation and CLI fixtures prove exact per-agent arguments, explicit override precedence, absent-setting parity and refusal before side effects.",
    "Onboarding and the vault template explain optional roles:, downstream_wikis: and hub_wiki: and require upgrading every reader before adding them. Runtime provenance records the 1.43.0 local-config helper.",
    "Portable upgrades and fresh installs include all helpers. Source pins, docs, changelog, tests and size checks agree."
  ],
  "gates": [
    [
      "node",
      "--test",
      "tests/delivery-operations-briefs-intake.test.mjs",
      "tests/delivery-operations.test.mjs",
      "tests/delivery-operations-env-probe.test.mjs",
      "tests/delivery-operations-portfolio.test.mjs",
      "tests/wiki-bootstrap-installers.test.mjs",
      "tests/claude-packaging.test.mjs",
      "tests/well-known-skills.test.mjs",
      "tests/release-notes.test.mjs"
    ],
    [
      "node",
      "--test",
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
    "commits": false,
    "stop": "Stop after draft validation and private handover. Any later local execution requires accepted charter review, exact approval and a separate bounded grant. Stop on drift, missing custody, failed gates or exhausted limits."
  },
  "budgets": {
    "minutes": 180,
    "corrections": 4
  }
}
```

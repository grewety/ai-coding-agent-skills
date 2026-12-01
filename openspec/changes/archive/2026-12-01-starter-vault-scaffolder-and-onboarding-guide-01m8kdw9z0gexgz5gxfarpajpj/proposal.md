---
metadata_version: 1
artifact: proposal
change: starter-vault-scaffolder-and-onboarding-guide-01m8kdw9z0gexgz5gxfarpajpj
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/133
---
# Proposal

## Why

The wiki skill currently provides templates and describes an adopter-owned CLI, leaving adopters to extract and maintain a separate runtime. A packaged starter and progressive onboarding make the existing release-train workflow usable across projects without duplicating its task authority.

## What Changes

- Package the vault runtime and hook in `wiki-delivery-sync`, with previewable init, project-add and upgrade operations and portable Linux, macOS and Windows handling.
- Generate a downloadable starter vault from the same source, and add human and agent onboarding with progressive, separately authorized setup prompts.
- Preserve existing user files and private bindings, retain native OpenSpec tasks as the only mutable task authority, and let offline setup complete when optional tools are absent.
- Verify scaffolding, multi-project registration, upgrades, path hygiene, packaging parity and documentation.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `delivery-wiki`: executable portable vault lifecycle, starter distribution and onboarding.

## Impact

The delivery-operations wiki skill, distribution builder, related installation and operational guides, and focused tests change. Existing vaults and target repositories require per-root preview and explicit confirmation before modifying existing content. Linux, macOS and Windows are supported targets; optional GitHub and reviewer CLIs are not prerequisites for local scaffolding. No second template repository, required external reviewer, profile modification, publication or implementation authority follows from this proposal.

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver a portable starter vault runtime, multi-project bootstrap, matching downloadable starter and dual-audience onboarding with verified local behavior.",
  "scope": ["skills/delivery-operations/wiki-delivery-sync", "skills/delivery-operations/AGENTS.md", "scripts/build-distribution.mjs", "scripts/AGENTS.md", "docs/getting-started.md", "docs/delivery-operations.md", "docs/openspec-installation.md", "docs/claude-installation.md", "docs/openspec-workflow.md", ".claude-plugin/marketplace.json", "README.md", "AGENTS.md", "openspec/specs/delivery-wiki", "tests/delivery-operations.test.mjs", "tests/publishing.test.mjs", "tests/local-profile-installation.test.mjs", "tests/native-installation.test.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs"],
  "invariants": ["OpenSpec tasks remain the sole mutable task authority.", "Preview and obtain confirmation per affected root before modifying existing user or tracked files; reject unsafe paths and preserve unrelated content.", "Verify local bindings are ignored and untracked before writing; never commit machine-local paths, credentials or profile state.", "Keep missing optional GitHub and reviewer CLIs from blocking safe offline local scaffolding, and report unverified optional steps honestly.", "Exclude tests/documentation.test.mjs and the openspec-delivery, autonomous-implementation-review, and release-train-supervisor skill packages; preserve existing reciprocal discovery safeguards."],
  "nonGoals": ["Require external review tooling for basic vault setup", "Maintain a second hand-edited template repository", "Modify installed profiles or live target repositories", "Publish, push, create a pull request or integrate"],
  "adaptableAssumptions": ["The live prototype can be adapted to a portable package while preserving the specified behavior and safeguards."],
  "acceptance": ["A scratch vault initializes and registers two mock repositories; strict wiki validation, doctor and reconcile report actual local and optional remote status.", "Preview, idempotency, conflicts, upgrades and private binding protections are exercised on isolated fixtures.", "Linux, macOS and Windows path and hygiene cases, bounded rename behavior and starter ZIP parity are verified.", "The short dual-audience onboarding, three progressive prompts, navigation, diagrams, installation inventories and affected version documentation are synchronized."],
  "gates": [["npm", "test"], ["npm", "run", "build"], ["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"]],
  "localAuthority": {"commits": true, "stop": "Stop on material drift, unsafe ambiguity, failed gates or exhausted grant; external publication requires separate authority."},
  "budgets": {"minutes": 30, "corrections": 3}
}
```

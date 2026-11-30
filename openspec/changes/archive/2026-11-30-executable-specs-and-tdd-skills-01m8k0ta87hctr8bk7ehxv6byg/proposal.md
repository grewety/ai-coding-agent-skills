---
metadata_version: 1
artifact: proposal
change: executable-specs-and-tdd-skills-01m8k0ta87hctr8bk7ehxv6byg
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/119
---

# Proposal

## Why

Downstream projects need portable ways to execute observable OpenSpec scenarios and practice vertical test-driven development. Package these methods as optional skills without changing this repository's own testing workflow.

## What Changes

- Add opt-in `openspec-spec-as-source` and `test-driven-development` packages with upstream MIT provenance, cross-language executable-spec helpers, and focused authoring and testing guidance.
- Distribute both in the separate `intent-driven-testing` Claude bundle and the existing static endpoint; synchronize inventories, installation guidance and tests.
- Preserve existing bundle selections, project workflow, installed profiles, and independent delivery boundaries.

## Capabilities

### New Capabilities

- `executable-specs-and-tdd`: optional executable OpenSpec and test-driven development skill packages and their distribution.

### Modified Capabilities

None.

## Impact

Two portable skill packages, distribution scripts, the marketplace, tests, and named installation and workflow documentation change. No automatic adoption, profile modification, publication, integration, or issue closure is authorized.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Deliver two opt-in portable executable-specification and test-driven-development skills, their dedicated marketplace bundle, synchronized distribution and documentation, and verified local finish readiness.",
  "scope": ["skills/software-development/openspec-spec-as-source", "skills/software-development/test-driven-development", "scripts", "docs/claude-installation.md", "docs/openspec-installation.md", "docs/openspec-workflow.md", "docs/delivery-operations.md", "openspec/specs/executable-specs-and-tdd", "tests/executable-specs-and-tdd.test.mjs", "tests/skills.test.mjs", "tests/native-installation.test.mjs", "tests/local-profile-installation.test.mjs", "tests/well-known-skills.test.mjs", "tests/fixture-durations.json", "tests/publishing.test.mjs", "tests/documentation.test.mjs", "tests/claude-packaging.test.mjs", ".claude-plugin/marketplace.json", "README.md", "AGENTS.md", "skills/software-development/AGENTS.md"],
  "invariants": ["The delivery-operations guide may change only its bulk package-count phrase; preserve sibling Orca adapter work and all other exclusive #116 and #118 paths.", "Preserve exact one-to-one source line fidelity in both helper implementations, fail closed on ambiguous or malformed inputs, and exclude archive deltas independently during discovery and composition.", "Keep original MIT copyright and permission notices with adapted material in complete distributed packages; do not activate either skill or modify this repository's own existing specs for executable Gherkin.", "Preserve existing marketplace bundle selections and publish the new two-skill intent-driven-testing bundle at 1.0.0; retain package collision and scanner boundaries.", "Keep each package at most 50 files, each script at most 65536 bytes and each current spec at most 63488 bytes; the unmodified Hermes scanner and all three negative controls must pass for both new packages with safe verdicts, zero findings and zero community-install refusals. Existing packages may retain only findings and refusals matching the exact 4214628870d08fcb91f390d82e6ec9dd3a1a6a8a baseline; add no findings, severity or occurrences.", "Keep the frozen plan unchanged during candidate commits, independently review the exact candidate, and only then use a checkbox-only acceptance child with independently retained child gates."],
  "nonGoals": ["Retrofit cucumber-js or behave to this repository's own tests or OpenSpec specifications.", "Import unrelated upstream skills, role shims or BDD git-zone rules.", "Push, open a pull request, integrate, publish, close the issue, modify an installed profile, or use shell rm -r or rm -rf."],
  "adaptableAssumptions": ["Distribution inventory totals currently say seven; preserve seven where it describes only the existing required workflow skills or historical artifacts, and update actual total-package claims to nine.", "Helper and fixture organization may adapt within the named scope while preserving the documented cross-stack behavior and safety boundaries."],
  "acceptance": ["Both complete opt-in packages include portable guidance and upstream MIT notices; the executable-spec package provides behaviorally equivalent zero-dependency JavaScript and Python extraction and effective composition, including MODIFIED and REMOVED masking, ADDED execution, duplicate-conflict handling, defensive archive exclusions, and identical source line locations.", "Synthetic cross-stack tests cover extraction, malformed inputs, active deltas and archived changes without changing this repository's existing specs; dedicated bundle and all supported distribution and native installation inventories include both complete packages.", "Synchronized documentation distinguishes the two optional skills from existing required workflow skills, and the delivery-operations companion edit changes only the authorized count phrase.", "All six exact gates pass on the candidate and checkbox child, including the unmodified trusted scanner comparison and negative controls; detached independent exact-candidate review has no findings or limitations and direct-edit finish readiness is verified."],
  "gates": [["openspec", "validate", "--all", "--strict"], ["npm", "run", "validate:openspec", "--", "--require-issue"], ["npm", "test"], ["npm", "run", "build"], ["npm", "run", "test:security"], ["git", "diff", "--check"]],
  "localAuthority": {"commits": true, "stop": "After separately recorded exact frozen-plan approval and bounded local grant, stop at verified local finish readiness, material drift, missing proof, failed gates or exhausted authority; no push or PR."},
  "budgets": {"minutes": 30, "corrections": 2}
}
```

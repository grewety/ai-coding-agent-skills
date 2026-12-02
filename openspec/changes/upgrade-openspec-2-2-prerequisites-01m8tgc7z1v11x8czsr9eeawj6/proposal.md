---
metadata_version: 1
artifact: proposal
change: upgrade-openspec-2-2-prerequisites-01m8tgc7z1v11x8czsr9eeawj6
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/171
---
# Proposal

## Why

OpenSpec 2.2.0 introduces a router and skill reference maintenance that affect prerequisites and governed delivery boundaries. Current guidance and compatibility evidence need synchronized verification before adoption.

## What Changes

- Verify 2.2.0 in isolated scratch environments and synchronize prerequisites, compatibility tests, packaging and documentation.
- Describe router boundaries, reference repair, global update side effects and required home isolation.
- Preserve the 2.1.1 minimum if a specified breaking compatibility is found; never upgrade the host global binary.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `openspec-integration`: Update prerequisite and governed delivery integration without exceeding the spec size ceiling.

## Impact

Delivery and next skills, prerequisite and installation guides, tests, marketplace metadata and current specifications are affected. Archived changes and installed profiles are excluded. Planning and local execution need their own authority; publication requires separate finish authority.

## Goal Contract

```openspec-goal-contract
{"schemaVersion":1,"outcome":"Adopt `@fission-ai/openspec` `2.2.0` (released with Node `>=22.20.0`, the new `/openspec` / `$openspec` skill router, skill `references/` directory installation/repair on `openspec init` and `openspec update`, and Windows `openspec.exe` lock-retry installation) across `grewety/ai-coding-agent-skills`—verifying live CLI compatibility in isolated scratch repositories, defining safe boundaries between the upstream `/openspec` router and our governed delivery contract (`change-name.mjs` ULID naming, `propose-to-finish-ready`, `/openspec-next`, `/openspec-delivery finish`), and synchronizing all prerequisite pins, documentation, and compatibility tests. **Fail-closed alternative:** if live scratch-repo verification of `openspec 2.2.0` reveals any breaking change to `openspec validate --strict`, `openspec archive`, or `openspec update` skill-package hygiene, document the exact blocker and keep `2.1.1` as the verified minimum until resolved.","scope":["skills/software-development/openspec-delivery","skills/software-development/openspec-next","docs/openspec-installation.md","docs/openspec-workflow.md","docs/openspec-metadata.md","docs/openspec-operator-tutorial.md","docs/claude-installation.md","docs/configurable-backends.md","docs/worker-runtime.md","openspec/specs/openspec-integration","tests/openspec-cli-compatibility.mjs","tests/delivery-runtime-setup.mjs","tests/agent-setup.test.mjs","tests/claude-packaging.test.mjs","tests/well-known-skills.test.mjs",".claude-plugin/marketplace.json","README.md","AGENTS.md","skills/software-development/AGENTS.md"],"invariants":["Preserve governed naming, charter review, frozen approval and separate finish authority against router chaining.","Run installation and update probes only in isolated scratch directories.","Keep current integration spec at most 45000 bytes and delivery package at most 50 files.","Synchronize all affected current documentation in the same change.","All scratch probes and tests isolate HOME, USERPROFILE and XDG_CONFIG_HOME under disposable /tmp directories; compatibility tests enforce isolation.","Document that openspec update may update global ~/.agents/skills even from a project."],"nonGoals":["Modify archived changes.","Drop explicit proposal, next or finish commands.","Upgrade the host global OpenSpec binary."],"adaptableAssumptions":["Configured custom profiles install the router; an empty fresh custom profile may install no skills and must be documented from observed evidence."],"acceptance":["Either isolated 2.2.0 core and configured-custom probes verify router, reference repair and sibling preservation and strict validation and archive work, or evidence establishes a specified breaking incompatibility, the exact blocker is documented, and 2.1.1 remains the verified minimum. Shared gates apply to the selected outcome.","Tests enforce isolated HOME, USERPROFILE and XDG_CONFIG_HOME and documentation warns that update may modify global skills.","Router guidance preserves naming, review, approval and finish boundaries; all affected pins and documentation are synchronized.","Promoted integration spec stays within 45000 bytes and delivery package within 50 files; declared gates pass."],"gates":[["npm","run","test:openspec"],["npm","test"],["npm","run","build"],["openspec","validate","--all","--strict"],["npm","run","validate:openspec","--","--require-issue"]],"localAuthority":{"commits":true,"stop":"Material scope drift, weakened safeguards, missing authority or exhausted budget"},"budgets":{"minutes":120,"corrections":2}}
```

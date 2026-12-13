---
metadata_version: 1
artifact: proposal
change: docs-lab-promotion-and-docs-dedup-01m9qyqvmrjxctnqabm0t1z3vp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/932
---

## Why

Operators must switch between the published site and contributor documents to understand which actions a scheduler can take, who may approve public work and how to recover a delivery. Repeated setup recipes can drift when the same command changes in several places.

## What Changes

Audit the repository guides against the message map. Teach each workflow once in the existing site, link to it from the old entry points and keep the contributor rules and executable checks close to their owners. Cover optional Hindsight isolation without requiring an installation.

## Capabilities

### Modified Capabilities

- `local-skill-installation` — extend onboarding through safe configuration, supervision and recovery with a single published home for each walkthrough.

## Impact

Documentation, contributor navigation and offline assertions change together. The distribution, generated site routes, installation mechanisms and permissions stay unchanged.

The current local-skill-installation spec is 17,420 UTF-8 bytes before promotion. The additional test shard checks consumers of the repository guides without expanding the allowed edit paths.

## Goal Contract

```openspec-goal-contract
{
  "schemaVersion": 1,
  "outcome": "Make the existing 21 docs-lab pages the complete user and operator guide and reduce docs/ to linked maintainer contracts with equivalent verification.",
  "scope": [
    "docs/claude-installation.md",
    "docs/delivery-operations.md",
    "docs/environment-preparation.md",
    "docs/getting-started.md",
    "docs/openspec-installation.md",
    "docs/openspec-operator-tutorial.md",
    "docs/openspec-workflow.md",
    "docs/package-installation.md",
    "docs-lab",
    "tests/documentation.test.mjs",
    "tests/docs-site.mjs",
    "tests/release-notes.test.mjs",
    "README.md",
    "AGENTS.md"
  ],
  "invariants": [
    "Keep 21 pages, one source line per paragraph, plain headings, relative links and valid anchors, CSP-safe output and README limits of 300 lines and 16000 UTF-8 bytes.",
    "Preserve contributor contracts, security disclosures, mechanical companions, release and CI assertions, test anchors and all pins including wiki-delivery-sync 1.25.0 and delivery-operations 1.32.0.",
    "Keep every contract anchor and required text in docs/*.md consumed by unchanged tests and scripts/check-candidate-contracts.mjs, including docs/delivery-operations.md, docs/package-installation.md, docs/openspec-workflow.md and docs/openspec-installation.md.",
    "Keep the projected local-skill-installation spec below 45000 UTF-8 bytes. Preserve explicit write authority, PR exclusion and memory isolation."
  ],
  "nonGoals": ["No skill, script, manifest, version, runtime, scheduler or PR intake changes.", "No live memory mounts, host setup, publication, PR, merge or archive."],
  "adaptableAssumptions": ["Legacy locations of tutorial prose and their corresponding test reads may change when the same behavior is checked at its canonical owner."],
  "acceptance": [
    "Readers can follow installation, discovery, configuration, metadata, intake, scheduled reporting, supervision, isolated memory and recovery from the site alone.",
    "Each repeated walkthrough in docs/ resolves to one site owner and offline assertions verify moved content and retained contracts.",
    "All gates pass and candidate output reports ok with zero failures, warnings and headroom alerts."
  ],
  "gates": [
    ["node", "--test", "tests/documentation.test.mjs", "tests/release-notes.test.mjs", "tests/claude-packaging.test.mjs", "tests/well-known-skills.test.mjs"],
    ["node", "scripts/test-shard.mjs", "--files", "tests/documentation.test.mjs,tests/release-notes.test.mjs,tests/delivery-operations-supervisor.test.mjs,tests/native-installation.test.mjs,tests/openspec-references.test.mjs,tests/operator-workflow.test.mjs,tests/openspec-orchestration-core.test.mjs,tests/low-touch-review.test.mjs,tests/openspec-delivery.test.mjs,tests/openspec-policy.test.mjs,tests/review-direct-receipts.test.mjs,tests/check-candidate.test.mjs,tests/claude-packaging.test.mjs,tests/well-known-skills.test.mjs"],
    ["npm", "run", "build"],
    ["openspec", "validate", "--all", "--strict"],
    ["npm", "run", "validate:openspec", "--", "--require-issue"],
    ["node", "scripts/check-candidate.mjs", "--base", "origin/main", "--json"]
  ],
  "localAuthority": {"commits": true, "stop": "Pause at plan freeze for independent charter-v1 review and approve-and-run. After approval stop at local handover, drift, lost authority or exhausted budget."},
  "budgets": {"minutes": 90, "corrections": 4}
}
```

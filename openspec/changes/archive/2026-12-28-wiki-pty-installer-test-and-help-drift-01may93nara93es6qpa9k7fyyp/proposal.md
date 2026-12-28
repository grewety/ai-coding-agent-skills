---
metadata_version: 1
artifact: proposal
change: wiki-pty-installer-test-and-help-drift-01may93nara93es6qpa9k7fyyp
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1143
---

# Proposal

## Why

The shell installer confirmation test can hang when its parent has a controlling terminal. Issue-intake help contradicts the existing Later-only requirement, and the delivery operations instruction chain has insufficient headroom for clear future guidance.

## What Changes

- Detach the non-terminal installer test from its controlling terminal and ensure bounded cleanup without weakening assertions.
- Align issue-intake help with Later creation and live approval for Ready status; add a nested regression test without changing fixture titles or shard inventories.
- Deduplicate the delivery operations child contract while preserving all invariants and restore at least 1,000 bytes of chain headroom.
- Synchronize wiki skill and CLI versions to 1.39.17, delivery-operations bundle to 1.49.25, and affected distribution companions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. Task-Guided execution and `skip_specs: true` apply because this fixes test isolation, reconciles help to the existing delivery-wiki requirement, and clarifies existing guidance without changing requirements. No spec delta is needed.

## Impact and authority

The work is limited to the paths below. Preserve public behavior, existing installer safety assertions, fixture duration and shard parity, portable package isolation, and historical version references where appropriate. No external runs, installed-profile changes, publication, push or protected finish are authorized by this proposal. Phase 1 itself only creates uncommitted planning artifacts. Implementation requires its own applicable approval and grant.

## Scope paths

```yaml
scope_paths:
  - openspec/changes/wiki-pty-installer-test-and-help-drift-01may93nara93es6qpa9k7fyyp/**
  - skills/delivery-operations/wiki-delivery-sync/scripts/wiki-help.mjs
  - skills/delivery-operations/wiki-delivery-sync/SKILL.md
  - skills/delivery-operations/wiki-delivery-sync/references/runtime-provenance.md
  - skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs
  - skills/delivery-operations/AGENTS.md
  - packages/delivery-wiki-cli/package.json
  - tests/wiki-bootstrap-installers.test.mjs
  - tests/delivery-operations.test.mjs
  - tests/delivery-operations-env-probe.test.mjs
  - tests/delivery-operations-portfolio.test.mjs
  - tests/delivery-operations-wave-train.mjs
  - tests/claude-packaging.test.mjs
  - tests/well-known-skills.test.mjs
  - tests/release-notes.test.mjs
  - tests/documentation.test.mjs
  - .claude-plugin/marketplace.json
  - CHANGELOG.md
  - README.md
  - AGENTS.md
  - docs/claude-installation.md
  - docs/delivery-operations.md
  - docs/environment-preparation.md
  - docs/openspec-workflow.md
```

## Charter boundaries and ceilings

Read-only sandbox cannot execute shell commands or rehash external files. Review and execution remain subject to the repository's exact-candidate and custody contracts. Standing brief-seal ceilings: `maxMinutes: 120`, `maxReviews: 12`, `budget: { schemaVersion: 2, mode: tokens, maxInvocationTokens: 1000000, maxRunTokens: 10000000, maxChangeTokens: 20000000, maxPackets: 20, maxRounds: 4 }`, `publicZeroCost: true`. These are ceilings, not authority to run or spend.

## Review charter

```json
{
  "clauses": [
    "Preserve public behavior, installer safety assertions, fixture duration and shard parity, portable package isolation, and historical version references.",
    "Keep process cleanup bounded and never signal the parent process group.",
    "Preserve all delivery operations contract invariants, owners, authority boundaries and clear links while restoring instruction-chain headroom."
  ],
  "boundaries": [
    "Read-only sandbox cannot execute shell commands or rehash external files",
    "Phase 1 changes only the three OpenSpec draft artifacts; implementation requires its own applicable approval and grant.",
    "No external runs, installed-profile changes, publication, push or protected finish."
  ],
  "tasks": ["1.1", "1.2", "2.1", "2.2", "3.1", "3.2", "4.1", "4.2", "5.1", "5.2", "5.3", "5.4", "5.5", "5.6"],
  "gates": [
    "node --test tests/wiki-bootstrap-installers.test.mjs tests/delivery-operations-supervisor.test.mjs tests/delivery-operations.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/check-candidate.test.mjs",
    "timeout 300 script -qec \"node --test --test-name-pattern='shell installer previews' tests/wiki-bootstrap-installers.test.mjs\" /dev/null",
    "timeout 300 setsid -w node --test --test-name-pattern='shell installer previews' tests/wiki-bootstrap-installers.test.mjs </dev/null",
    "node scripts/build-distribution.mjs",
    "openspec validate --all --strict",
    "node scripts/validate-openspec-metadata.mjs --require-issue",
    "node scripts/check-candidate.mjs --base origin/main --json"
  ]
}
```

## Verification

```sh
node --test tests/wiki-bootstrap-installers.test.mjs tests/delivery-operations-supervisor.test.mjs tests/delivery-operations.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-portfolio.test.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs tests/check-candidate.test.mjs
timeout 300 script -qec "node --test --test-name-pattern='shell installer previews' tests/wiki-bootstrap-installers.test.mjs" /dev/null
timeout 300 setsid -w node --test --test-name-pattern='shell installer previews' tests/wiki-bootstrap-installers.test.mjs </dev/null
node scripts/build-distribution.mjs
openspec validate --all --strict
node scripts/validate-openspec-metadata.mjs --require-issue
node scripts/check-candidate.mjs --base origin/main --json
```

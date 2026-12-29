---
metadata_version: 1
artifact: proposal
change: wave-cli-error-01mazhhg00jpfqjxbqgeadtfg5
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1200
---

# Portable GitHub pagination for wiki reconciliation

## Why

Online reconciliation cannot verify GitHub claims with gh 2.45.0 because its API command does not support `--slurp`. This leaves verification pending even when the remote is otherwise accessible.

## What Changes

- Parse paginated `gh api --paginate` output into the existing array-of-pages contract without `--slurp`, retaining fail-closed verification.
- Add isolated regression coverage for pagination shapes, command arguments and failures.
- Bump wiki-delivery-sync and @grewety/delivery-wiki from 1.42.1 to 1.42.2 and delivery-operations from 1.56.0 to 1.56.1, synchronizing affected companions.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This compatibility repair preserves the existing verification contract; `skip_specs: true`. Prescribed implementation, tests and synchronized packaging select Task-Guided execution.

## Impact and authority

Phase 1 permits uncommitted planning only. Implementation requires matching approval and a separate bounded grant. Preserve existing remote identity, consistency and error checks. Do not edit `openspec/specs/` or autonomous-implementation-review files. Preserve unrelated edits in shared companions, including concurrent changes #1199 and #1201. The declared ceilings are `maxMinutes: 120`, `budgetMode: unlimited`, and `maxReviews: 12`; they do not grant authority.

## Scope paths

```yaml
scope_paths:
  - openspec/changes/wave-cli-error-01mazhhg00jpfqjxbqgeadtfg5/**
  - skills/delivery-operations/wiki-delivery-sync/scripts/wiki-overlap.mjs
  - skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs
  - skills/delivery-operations/wiki-delivery-sync/SKILL.md
  - skills/delivery-operations/AGENTS.md
  - .claude-plugin/marketplace.json
  - packages/delivery-wiki-cli/package.json
  - CHANGELOG.md
  - README.md
  - AGENTS.md
  - docs/environment-preparation.md
  - docs/claude-installation.md
  - docs/delivery-operations.md
  - docs/openspec-workflow.md
  - tests/delivery-operations-portfolio.test.mjs
  - tests/delivery-operations.test.mjs
  - tests/delivery-operations-env-probe.test.mjs
  - tests/delivery-operations-wave-train.mjs
  - tests/wiki-oss-pr-lifecycle.mjs
  - tests/claude-packaging.test.mjs
  - tests/well-known-skills.test.mjs
  - tests/wiki-bootstrap-installers.test.mjs
  - tests/release-notes.test.mjs
  - tests/documentation.test.mjs
```

## Review charter

```json
{
  "clauses": [
    "Preserve complete paginated inventories and fail closed on unavailable, malformed or incomplete remote evidence.",
    "Preserve package isolation, version consistency, fixture isolation and unrelated parallel changes."
  ],
  "boundaries": [
    "Phase 1 is uncommitted planning only; implementation requires matching approval and a separate bounded grant.",
    "Do not edit current specs or autonomous-implementation-review files."
  ],
  "tasks": ["1.1", "1.2", "2.1", "3.1"],
  "gates": [
    "node --test tests/delivery-operations-portfolio.test.mjs tests/delivery-operations.test.mjs tests/delivery-operations-env-probe.test.mjs tests/delivery-operations-wave-train.mjs tests/wiki-oss-pr-lifecycle.mjs tests/claude-packaging.test.mjs tests/well-known-skills.test.mjs tests/wiki-bootstrap-installers.test.mjs tests/release-notes.test.mjs tests/documentation.test.mjs",
    "npm run build",
    "openspec validate --all --strict",
    "npm run validate:openspec -- --require-issue",
    "npm run check:candidate -- --base origin/main --json"
  ]
}
```

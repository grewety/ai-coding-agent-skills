---
metadata_version: 1
artifact: proposal
change: fix-wiki-slurp-remaining-sites-01mb0rh04xeqn1npafe48hzv14
github_issue: https://github.com/grewety/ai-coding-agent-skills/issues/1211
---

# Proposal

## Why

Three remaining paginated GitHub reads use `--slurp`, undermining compatibility with gh 2.45.0 and newer. A shared parser can preserve complete, fail-closed page handling without duplicating the existing overlap implementation.

## What Changes

- Replace the three remaining `--paginate --slurp` calls with compatible paginated reads and share `decodePages` from `lib.mjs` with intake and overlap.
- Preserve ordering, existing return shapes, non-paginated reads, and fail-closed treatment of incomplete output and process failures. Add deterministic mocked-gh regressions for both affected paths.
- Update wiki-delivery-sync from 1.42.2 to 1.42.3 and delivery-operations from 1.56.1 to 1.56.2, including affected distribution companions and assertions. Keep README at or below 15,200 bytes and below its 16,000-byte maximum, overlap below 890 lines, and the package at 55 of 60 files.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

None. This compatibility repair preserves existing requirements: `scope_specs: none` and `skip_specs: true`. Prescribed method and boundaries select Task-Guided planning.

## Impact

The prospective scope is exactly:

```yaml
scope_paths:
  - skills/delivery-operations/wiki-delivery-sync/scripts/lib.mjs
  - skills/delivery-operations/wiki-delivery-sync/scripts/wiki-issue-intake.mjs
  - skills/delivery-operations/wiki-delivery-sync/scripts/wiki-overlap.mjs
  - skills/delivery-operations/wiki-delivery-sync/scripts/scaffold.mjs
  - skills/delivery-operations/wiki-delivery-sync/SKILL.md
  - skills/delivery-operations/AGENTS.md
  - .claude-plugin/marketplace.json
  - CHANGELOG.md
  - README.md
  - AGENTS.md
  - docs/claude-installation.md
  - docs/delivery-operations.md
  - docs/environment-preparation.md
  - docs/openspec-workflow.md
  - packages/delivery-wiki-cli/package.json
  - tests/claude-packaging.test.mjs
  - tests/delivery-operations-env-probe.test.mjs
  - tests/delivery-operations-portfolio.test.mjs
  - tests/delivery-operations-wave-train.mjs
  - tests/delivery-operations.test.mjs
  - tests/documentation.test.mjs
  - tests/release-notes.test.mjs
  - tests/well-known-skills.test.mjs
  - tests/wiki-bootstrap-installers.test.mjs
  - tests/wiki-issue-intake.mjs
  - tests/wiki-oss-pr-lifecycle.mjs
  - openspec/changes/fix-wiki-slurp-remaining-sites-01mb0rh04xeqn1npafe48hzv14/**
```

No specification changes or changes to `tests/test-shard*` are in scope. No CLI behavior change beyond fixing pagination compatibility is intended. This draft grants no implementation, commit, remote write, integration or publication authority; those require the applicable separate approvals and grants. Preserve unrelated concurrent work.
